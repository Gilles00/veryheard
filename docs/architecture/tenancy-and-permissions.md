# Tenancy and permissions

Multi-tenancy is the product's main risk. Everything here is enforced **in the database and the API, never
only by hiding buttons**. Business rules for roles and permissions: `docs/features/identity-and-membership/README.md`.

## 1. Model

- **One auth user per person** (D-028). `app.profiles` is the platform identity.
- **Organisations** are tenants (`kind` company or bpo). Every tenant-owned row has `org_id not null`,
  indexed first in composite indexes, `unique (org_id, id)`, and child tables reference parents with
  composite FKs `(org_id, parent_id) → parent (org_id, id)` so no row can point into another tenant (D-013).
- **Memberships** give staff access: role (a set of permission keys) + optional scopes (branches, teams,
  queues). Customers need no membership: their rows are reached through `contacts.user_id = auth.uid()`.
- **Platform staff** have platform roles and no tenant membership; content only through support access
  (D-029). **BPO** agents act only inside active delegation grants (D-030, Phase 3).

## 2. Helpers (`private`, used by policies and commands)

| Helper | Returns |
|---|---|
| `is_member(org)` | Active membership, active profile, organisation `active` or `onboarding` |
| `has_perm(org, perm)` | The membership's role holds the permission |
| `in_scope(org, queue, branch)` | Membership scopes allow the object (no scopes = whole organisation) |
| `grant_allows(client_org, perm, queue)` | Phase 3 BPO grants; returns false until M20 |
| `can_act(org, perm, queue default null, branch default null)` | `(has_perm and in_scope) or grant_allows` |
| `can_see_conversation(id)`, `can_see_case(id)` | Staff visibility: `can_act(view)` + collaborator task rule + support access |
| `is_my_conversation(id)`, `is_my_case(id)` | Customer visibility through `contacts.user_id = auth.uid()` |
| `is_platform(role)`, `has_support_access(org, kind, id)` | Platform role; an active support-access grant (logs the read) |
| `aal2()` | `(auth.jwt() ->> 'aal') = 'aal2'` |
| `layer_visible(layer, org, object)` | Data-layer check for derived rows (D-122) |

Policies wrap helpers as `(select private.x(...))` so they run once per statement.

## 3. Request context

- **Workspace**: the organisation is in the URL (`/v1/orgs/{org_id}/…`, web `/o/<slug>/…`). Django resolves
  the membership for early errors, but commands **derive `org_id` from the target row** and never trust an
  `org_id`, `user_id` or role from the client for authorisation.
- **BPO** (Phase 3): `/v1/providers/{provider_id}/clients/{client_id}/…`, one client per request.
- **Customers**: no organisation context; `/v1/me/...`, `/v1/conversations/...`, `/v1/cases/...`.
- **Work mode** (D-102): the app calls workspace endpoints with the same checks as the web; nothing extra.

## 4. Enforcement layers (all of them, every time)

| Layer | What it checks | Failure |
|---|---|---|
| Django authentication | Valid token, active session where required, not anonymous unless allowed | `401` |
| DRF permission class | Membership and permission key for an early, friendly error | `403` / `404` |
| SQL command | Same checks from the row's `org_id`, plus state and `aal2` | `P0001` code → mapped status |
| RLS | Every read and every row the command touches | No rows → `404` |
| Realtime authorisation | RLS on `realtime.messages` with the same helpers | Join refused |
| Storage | Paths start with `org_id`; signed URLs only after an RLS-checked read of the attachment row | `404` |

Unknown or invisible objects return `NOT_FOUND`, never `FORBIDDEN`, so existence does not leak.

## 5. Permission catalogue in code

- The catalogue is data (`app.permissions`, seeded by migration) and an enum in `packages/core` and the Dart
  client (generated from the contract's `PermissionKey` schema).
- Clients show or hide actions from `permissions[]` returned by `GET /v1/me`, never from role names.
- Adding a permission = migration (catalogue + role templates) + contract enum value + tests.

## 6. Tests (mandatory, `docs/delivery/testing/tenant-isolation.md`)

For every tenant table and command: member of org A cannot read or write org B; removed or suspended member
refused on the next request; scopes respected; collaborator sees only cases with their tasks; customer sees
only own rows; **no path returns an L1/L2 row to a customer**; platform staff refused without support
access; BPO agent without an active grant refused (Phase 3). API tests repeat the key cases through HTTP.
