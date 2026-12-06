#!/usr/bin/env bash
# The only way this machine runs Supabase commands against a cloud project (D-053). Every command targets the
# project named by SUPABASE_DEV_PROJECT_REF in the root .env.local, and only after the Supabase API confirms that
# this ref is the project called veryheard-dev. Staging and production are never reachable from here.
#
# Usage (through pnpm): db:link | db:push | db:test | db:types | db:query | db:reset-dev [allowed flags]
# The guard always picks the target and accepts only the flags listed in allowed_flags. db:query is always read-only:
# schema and data changes go through migrations (CLAUDE.md › Tools).
set -euo pipefail

ROOT="${VERYHEARD_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}"
ENV_FILE="$ROOT/.env.local"
DEV_PROJECT_NAME="veryheard-dev"
TYPES_FILE="packages/core/src/db.types.ts"

die() {
  printf 'supabase-dev: %s\n' "$*" >&2
  exit 1
}

usage() {
  die "usage: supabase-dev.sh link|push|test|types|query|reset-dev [flags]"
}

# Reads one KEY=value line from .env.local without sourcing the file (nothing in it is ever executed).
env_value() {
  local key=$1 line="" first last
  [[ -f $ENV_FILE ]] || die "no .env.local at the repository root: copy .env.example to .env.local and fill it in (docs/delivery/runbooks/local-setup.md §4)"
  line=$(grep -E "^[[:space:]]*(export[[:space:]]+)?${key}[[:space:]]*=" "$ENV_FILE" | tail -n 1 || true)
  [[ -n $line ]] || return 0
  line=${line#*=}
  line=${line%$'\r'}
  line="${line#"${line%%[![:space:]]*}"}"
  line="${line%"${line##*[![:space:]]}"}"
  if [[ ${#line} -ge 2 ]]; then
    first=${line:0:1}
    last=${line:$((${#line} - 1)):1}
    if [[ ($first == '"' && $last == '"') || ($first == "'" && $last == "'") ]]; then
      line=${line:1:$((${#line} - 2))}
    fi
  fi
  printf '%s' "$line"
}

# The only flags each command accepts. Anything else that starts with "-" is refused, so no flag, alias or `=value`
# form (--remote, --linked=true, --project-id, --db-url, --workdir, --profile, --read-only=false, `--` …) can pick
# another target or turn a check off.
# No --debug anywhere: debug output could include connection details. query takes no --read-only of its own: the
# guard always passes --read-only=true (with an explicit value the CLI never reads the next argument as the flag's).
allowed_flags() {
  case $cmd in
    push) printf '%s' '--dry-run --include-all --include-roles --yes' ;;
    query) printf '%s' '--file -f' ;;
    *) printf '%s' '' ;;
  esac
}

# query takes SQL or a file, test takes test paths; the other commands take flags only.
takes_positionals() {
  [[ $cmd == query || $cmd == test ]]
}

check_args() {
  local allowed allowed_list a expect_value=0
  allowed_list=$(allowed_flags)
  allowed=" $allowed_list "
  for a in "$@"; do
    if [[ $expect_value == 1 ]]; then
      expect_value=0
      [[ $a != -* ]] || die "-f/--file needs a file path, not $a"
      continue
    fi
    case $a in
      --file=?*) [[ $cmd == query ]] || die "$a is not allowed: the guard chooses the target ($DEV_PROJECT_NAME); $cmd accepts only: ${allowed_list:-no flags}" ;;
      -*)
        [[ $allowed == *" $a "* ]] ||
          die "$a is not allowed: the guard chooses the target ($DEV_PROJECT_NAME); $cmd accepts only: ${allowed_list:-no flags}"
        [[ $a == -f || $a == --file ]] && expect_value=1
        ;;
      *) takes_positionals || die "$cmd takes no arguments besides its flags (got: $a)" ;;
    esac
  done
  [[ $expect_value == 0 ]] || die "-f/--file needs a file path"
}

# The Supabase API must name this ref veryheard-dev; a staging or production ref pasted into .env.local stops here.
verify_dev_project() {
  local json name
  json=$(command supabase projects list --output-format json </dev/null) ||
    die "could not list your Supabase projects: run \`supabase login\` and try again"
  name=$(printf '%s' "$json" | REF="$REF" node -e '
    let s = "";
    process.stdin.on("data", (c) => (s += c)).on("end", () => {
      let data;
      try { data = JSON.parse(s); } catch { process.exit(0); }
      const list = Array.isArray(data) ? data : Object.values(data ?? {}).find(Array.isArray) ?? [];
      const p = list.find((x) => x && (x.ref === process.env.REF || x.id === process.env.REF));
      if (p && typeof p.name === "string") process.stdout.write(p.name);
    });
  ')
  [[ $name == "$DEV_PROJECT_NAME" ]] ||
    die "project $REF is \"${name:-not one of your projects}\", not $DEV_PROJECT_NAME: refusing (D-053)"
}

use_db_password() {
  local pw
  pw=$(env_value SUPABASE_DEV_DB_PASSWORD)
  [[ -n $pw ]] || die "SUPABASE_DEV_DB_PASSWORD is missing from .env.local"
  export SUPABASE_DB_PASSWORD=$pw
}

cmd=${1:-}
[[ $# -gt 0 ]] && shift
case $cmd in
  link | push | test | types | query | reset-dev) ;;
  *) usage ;;
esac
check_args "$@"

# Supabase environment variables from the shell could change the target or answer prompts; only the login token
# stays. The CLI still reads SUPABASE_* from .env files at the root and in supabase/, but the --remote flag the guard
# passes outranks them, and the CLI ignores SUPABASE_YES from a file.
for v in $(compgen -e); do
  case $v in
    SUPABASE_ACCESS_TOKEN) ;;
    SUPABASE_*) unset "$v" ;;
  esac
done

REF=$(env_value SUPABASE_DEV_PROJECT_REF)
[[ $REF =~ ^[a-z]{20}$ ]] ||
  die "SUPABASE_DEV_PROJECT_REF in .env.local is missing or is not a project ref (20 lowercase letters)"
verify_dev_project
cd "$ROOT"

case $cmd in
  link)
    [[ $# -eq 0 ]] || die "link takes no arguments: it links $DEV_PROJECT_NAME"
    use_db_password
    exec supabase link "$REF"
    ;;
  push)
    use_db_password
    exec supabase db push --remote="$REF" "$@"
    ;;
  test)
    if ! { command -v docker >/dev/null 2>&1 && docker info >/dev/null 2>&1; }; then
      die "supabase test db runs pg_prove in Docker, and this machine runs none (D-053). pgTAP runs in CI's db job: push the branch and read that job (D-195)."
    fi
    use_db_password
    exec supabase test db --remote="$REF" "$@"
    ;;
  types)
    tmp=$(mktemp)
    trap 'rm -f "$tmp"' EXIT
    command supabase gen types --lang typescript --remote="$REF" --schema app "$@" >"$tmp"
    mkdir -p "$(dirname "$TYPES_FILE")"
    mv "$tmp" "$TYPES_FILE"
    trap - EXIT
    printf 'supabase-dev: wrote %s\n' "$TYPES_FILE"
    ;;
  query)
    exec supabase db query --remote="$REF" --read-only=true "$@"
    ;;
  reset-dev)
    { : </dev/tty; } 2>/dev/null || die "reset-dev needs a terminal: a person runs it, never a script or an agent"
    printf 'This drops every user schema in %s (%s) and replays the migrations.\nType the project ref to continue: ' \
      "$DEV_PROJECT_NAME" "$REF" >/dev/tty
    read -r answer </dev/tty || die "no answer: nothing changed"
    [[ $answer == "$REF" ]] || die "the ref did not match: nothing changed"
    use_db_password
    exec supabase db reset --remote="$REF" "$@"
    ;;
esac
