# Veryheard API (`apps/api`)

Django REST framework on Vercel (D-110): the only door to business data (D-111). Rules: `AGENTS.md`,
`docs/architecture/api-boundary.md`; contract: `docs/contracts/http/`.

## Commands (from the repository root)

| Command | Does |
|---|---|
| `pnpm api:dev` | Serves the API on `http://127.0.0.1:8000` against `veryheard-dev`, with `apps/api/.env.local` (names in `.env.example`) |
| `pnpm api:test` | pytest. Database tests need the local Supabase stack, so they run in CI (D-195) and are skipped here |
| `cd apps/api && uv run ruff check . && uv run mypy veryheard` | Lint and types, as CI runs them |

## How a request runs

`veryheard/core/` holds the pipeline every endpoint goes through (`docs/architecture/api-boundary.md` §2):

1. `headers.py`: request id, structured access log, security headers (D-129), 1 MB body limit.
2. `auth.py`: the Supabase access token, verified against the project's JWKS (ES256 only, D-128).
3. `views.py`: `ApiView`, the base of every endpoint. It declares how the endpoint authenticates (`bearer`,
   `bearer-or-anonymous`, `none`) and runs permissions and the handler inside one transaction.
4. `db.py`: that transaction starts with `set_config('role', …, true)` and the caller's claims, so RLS and the SQL
   commands see the caller (D-113). `service_worker` is reachable only inside `@system_task`.
5. `errors.py`: every error as `application/problem+json` with a stable `code`; SQL `P0001` codes map to the same
   codes.

Settings: `veryheard/settings/{base,dev,test,prod}.py`; `prod` is the default and runs on Vercel.
