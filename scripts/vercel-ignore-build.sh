#!/bin/sh
# The `ignoreCommand` of every Vercel project (D-225): exit 0 skips the build, anything else builds.
# A push builds a project only when it changed something that project is built from since the project's last
# successful deployment on that branch or, when Vercel gives no previous deployment, since develop (D-229). Vercel
# runs this in the project's root directory (`apps/<app>`), in a shallow clone, before any install: POSIX sh and git
# only. It skips only when sure; any doubt builds.
# Prints one line saying why, with at most one file path and never a file's contents.
#
# Usage: sh ../../scripts/vercel-ignore-build.sh <customer|workspace|console|api>
# Reads VERCEL_GIT_COMMIT_REF and VERCEL_GIT_PREVIOUS_SHA (set by Vercel when an Ignored Build Step exists and the
# project exposes system environment variables), and VERYHEARD_REPO_URL (tests only; default: the GitHub repository).

project="${1:-}"
ref="${VERCEL_GIT_COMMIT_REF:-}"
previous="${VERCEL_GIT_PREVIOUS_SHA:-}"

build() {
  echo "vercel-ignore-build: build $project: $1"
  exit 1
}

skip() {
  echo "vercel-ignore-build: skip $project: $1"
  exit 0
}

case "$project" in
  customer | workspace | console | api) ;;
  *) build "unknown project name (expected customer, workspace, console or api)" ;;
esac

# The workflows deploy develop and main in order (D-222); git.deploymentEnabled already stops these builds.
case "$ref" in
  develop | main) skip "the workflows deploy $ref" ;;
esac

if [ -n "$previous" ]; then
  case "$previous" in
    *[!0-9a-f]*) build "VERCEL_GIT_PREVIOUS_SHA is not a commit hash" ;;
  esac
  [ "${#previous}" -eq 40 ] || [ "${#previous}" -eq 64 ] || build "VERCEL_GIT_PREVIOUS_SHA is not a full commit hash"
  git cat-file -e "$previous^{commit}" 2>/dev/null || build "the previous deployment's commit is not in this clone"
  since="the previous deployment"
else
  # No previous SHA: the branch's first deployment, or a project whose system variables are not exposed (the web
  # apps, D-216). Compare the branch with develop's tip instead (D-229). Vercel's clone has no `origin` remote and
  # those projects get no repository variables either, so the URL is fixed (public repository, D-220); if the fetch
  # fails (a private repository, no network) the project builds. A two-dot diff, so what develop gained after the
  # branch started counts too: more builds, never fewer. git's output stays hidden and it never prompts.
  url="${VERYHEARD_REPO_URL:-https://github.com/Gilles00/veryheard.git}"
  GIT_TERMINAL_PROMPT=0 git fetch --quiet --no-tags --depth=1 "$url" develop >/dev/null 2>&1 ||
    build "no previous SHA and develop could not be fetched"
  previous="$(git rev-parse --verify --quiet 'FETCH_HEAD^{commit}' 2>/dev/null)" ||
    build "no previous SHA and no develop commit"
  since="develop"
fi

# --no-renames lists both sides of a move, so a file moved out of a skipped path still counts.
changed="$(git diff --name-only --no-renames "$previous" HEAD 2>/dev/null)" || build "git diff failed"
[ -n "$changed" ] || build "nothing changed since $since (a redeploy, or a branch equal to develop)"

# Exit 0 when a changed path can affect this project's build, 1 when it cannot. Paths are from the repository root.
affects() {
  if [ "$project" = api ]; then
    # The API's build reads only apps/api (its vercel.json installs with uv from there).
    case "$1" in
      apps/api/*) return 0 ;;
      *) return 1 ;;
    esac
  fi
  # A web app: only these paths cannot affect it; anything else, including a new root file, can.
  case "$1" in
    "apps/$project/"*) return 0 ;;
    docs/* | .claude/* | .codex/* | .opencode/* | .agents/* | .github/* | supabase/* | scripts/*) return 1 ;;
    apps/api/* | apps/mobile/* | apps/customer/* | apps/workspace/* | apps/console/*) return 1 ;;
    opencode.jsonc) return 1 ;;
    */*) return 0 ;;
    *.md) return 1 ;;
    *) return 0 ;;
  esac
}

needed=""
while IFS= read -r path; do
  if affects "$path"; then
    needed="$path"
    break
  fi
done <<EOF
$changed
EOF

[ -n "$needed" ] && build "$needed changed"
skip "nothing it is built from changed since $since"
