# Local setup

For the human developer, once, before the first Claude Code session. Commands change between tool versions; if one
fails, check the official docs of the installed version.

## 1. Tools

| Tool | Why | Check |
|---|---|---|
| Node.js 26 LTS (`.nvmrc`; `nvm install 26`) | Web apps, tooling | `node -v` |
| pnpm (version in `packageManager`; `corepack enable`) | JS packages and workspaces | `pnpm -v` |
| uv (installs Python 3.14 itself: `uv python install 3.14`) | Django API | `uv --version` |
| Flutter 3.50 stable + Xcode (iOS) + Android Studio / SDK | Mobile | `flutter doctor` |
| Supabase CLI (version in `docs/architecture/stack-and-versions.md`) | Migrations, local tests, functions | `supabase --version` |
| Deno 2.x | Edge functions | `deno --version` |
| Git, GitHub CLI (`gh auth login`) | PRs | `gh auth status` |
| Vercel CLI | Logs, env pulls (never production deploys from the laptop) | `vercel --version` |
| Claude Code (review subagents in `.claude/agents/`, D-169, D-191) | Agents | `claude --version`; the session lists `reviewer` and `security-reviewer` |
| Google Chrome (your normal browser) | Playwright browser tests use it; never run `playwright install` (D-142) | Chrome → About Google Chrome |

No Docker on this machine (D-053): development uses the cloud dev project; CI runs the local stack.

## 2. Repository (D-061)

Done once by Gordon; agents never create repositories, and change repository settings only through a prompt Gordon
approves (D-188).

1. On GitHub, create the private repository `Gilles00/veryheard`, empty (no README, licence or `.gitignore`).
2. In the folder that holds this documentation, make the first commit and push `main` and `develop`:

   ```bash
   git init -b main
   git config user.name "Gordon"                    # every commit carries this identity (D-186)
   git config user.email "gmatsiko@byanyuma.com"
   git add .
   git status --short        # no .DS_Store and no .env files listed
   git commit -m "docs: add the veryheard documentation"
   git remote add origin https://github.com/Gilles00/veryheard.git
   git push -u origin main
   git checkout -b develop && git push -u origin develop
   gh repo edit --default-branch develop
   ```

3. Branch protection and GitHub Environments are set up in M0.10.

`.env*` files are never committed; copy each `.env.example` to `.env.local`.

## 3. MCP servers for Claude Code

- **Figma**: `claude mcp add --transport http figma https://mcp.figma.com/mcp`, then authenticate.
- **Supabase**, read-only and scoped to the dev project:
  `claude mcp add --scope local --transport http supabase "https://mcp.supabase.com/mcp?project_ref=<dev-ref>&read_only=true"`
- **Vercel** (optional, read logs): the official Vercel MCP server, read-only use.
- Run `/mcp` to confirm.

## 4. Supabase projects (D-061)

Created by Gordon in the Supabase dashboard, all new, in region `eu-west-1` (Ireland, D-194). Two organisations (D-145): a
Free Plan organisation for `veryheard-dev` and `veryheard-staging`, and a Pro organisation for `veryheard-prod`.
Supabase allows two active free projects per person across all organisations where they are Owner or Admin; paused
projects do not count. Settings per project: `docs/delivery/runbooks/supabase.md`.

1. `veryheard-dev`, before M0.2. Keep its ref and database password in a password manager and in the root
   `.env.local` (`SUPABASE_DEV_PROJECT_REF`, `SUPABASE_DEV_DB_PASSWORD`): `cp .env.example .env.local`, then fill in the
   two values yourself (agents never read or write `.env` files).
2. `supabase login`, then `pnpm db:link` once M0.2 has added `scripts/supabase-dev.sh` (it refuses every other
   project).
3. After M0.2: set the `veryheard_api` password on dev with `pnpm db:role-password veryheard_api` (D-198;
   `docs/delivery/runbooks/supabase.md` step 3) and put the transaction pooler URL (port 6543, user
   `veryheard_api.<ref>`) in `apps/api/.env.local` as `DATABASE_URL`, with `SUPABASE_URL`, `SUPABASE_JWKS_URL` and
   `SUPABASE_JWT_ISSUER` (names in `apps/api/.env.example`). `pnpm api:dev` then serves the API on
   `http://127.0.0.1:8000` against the dev project.
4. Auth settings per `docs/delivery/runbooks/supabase.md` (the dev project uses the built-in email until Brevo is set up, then Brevo with the dev API key, D-183; local runs use the mail catcher).
5. `veryheard-staging` before M0.10 turns on deployments, and `veryheard-prod` before the first production release.
   This machine never links them (D-053): their refs and database passwords go only into the `staging` and
   `production` GitHub Environment secrets, and their URLs and publishable keys into the Vercel projects'
   environment variables.

## 5. Dev users (`pnpm db:seed-users`, M1.8)

Creates on the dev project only (the script refuses any other URL), with one shared password from
`DEV_TEST_PASSWORD` and emails you control or `@veryheard.test` addresses:
Everything follows the global demo dataset (D-152, `docs/delivery/testing/demo-data.md`): launch-market names,
places, currencies and time zones, fiction-range phone numbers, never Ugandan data.

- Customers: `customer1@veryheard.test` (Maya Chen, Toronto) to `customer4@veryheard.test` (Daniel Okafor, London)
  (email code sign-in; codes appear in the dashboard's Auth logs on dev).
- Two companies, "Fernway Market" (Seattle, USD) and "Brightfield Solar" (Manchester, GBP), each with owner,
  admin, supervisor, two agents, a collaborator and a finance member: `<role>@fernway.test`, `<role>@brightfield.test`.
- One unclaimed company, "Quayside Hardware" (Dublin, EUR), with a waiting case from Liam O'Connor.
- One platform staff member: `platform@veryheard.test` (TOTP enrolled on first console sign-in).
- One person who is both a customer and a Fernway agent: Sam Rivera (tests D-028).
Safe to run again; existing users are skipped. Never deletes users.

## 6. Check the settings

Run `claude` in the repo, then `/memory` (CLAUDE.md and AGENTS.md loaded) and `/permissions` (allow and deny rules
active).

## 6a. Real Safari tests (once; D-144)

Run `safaridriver --enable` in Terminal (asks for your Mac password), or in Safari choose Develop → Developer
Settings… → **Allow remote automation**. Nothing is downloaded: Safari and `safaridriver` ship with macOS, and the
iPhone run uses an iOS Simulator runtime Xcode already has. Details: `docs/delivery/testing/real-safari.md`.

## 7. First prompt for Claude Code
>
> Read AGENTS.md, CLAUDE.md and docs/README.md. Start work item docs/delivery/work-items/m0/M0.0-repository.md on a
> new branch. Before writing code, list the steps, the files you will touch, the tests you will add and your
> questions. Stop after opening the PR.

One work item per session; `/clear` after each merged PR. When you answer an open question, tell Claude Code to record
it as a decision.
