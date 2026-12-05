# Dependency updates (D-124)

## At the start of each milestone

1. `pnpm outdated -r`, `pnpm outdated --dir .github/deploy-tools` (the CI-only Vercel CLI), `uv lock --upgrade --dry-run` (in `apps/api`), `flutter pub outdated` (in `apps/mobile`),
   `supabase --version` vs latest, Node/Python/Flutter channel versions, GitHub Actions (Dependabot PRs).
2. Upgrade to the latest **stable** releases older than 7 days, one ecosystem per PR (`chore(deps): …`), reading each
   changelog for breaking changes.
3. Update `docs/architecture/stack-and-versions.md` (installed column) in the same PR.
4. Majors (Django, Next.js, Flutter, React, TypeScript, DRF, supabase clients) get their own PR and a note in the
   milestone's work items.

## Dependabot

Configured in `.github/dependabot.yml` for npm (pnpm), uv, pub and GitHub Actions; grouped minor/patch updates
weekly; cooldown 7 days (majors 14 days); security updates are raised immediately. Agents may update a Dependabot PR
branch to fix breakages; Gordon merges.

## Security exceptions to the cooldown

When an advisory needs a release younger than 7 days: add the exact version to `minimumReleaseAgeExclude` (pnpm) or
`exclude-newer-package` (uv) with the advisory link in the PR, and remove the exception in the next milestone
upgrade.

## Adding a new dependency

Ask first if it is not in `stack-and-versions.md`. The PR states: why it is needed, alternatives considered, licence,
maintenance signals (recent releases, maintainers), version age, install scripts (must be none or allow-listed),
and bundle impact for web or app size impact for Flutter.
