# Tenant isolation and layer tests

The cross-tenant and layer tests are the most important tests in the repository. A PR that adds a table, policy,
view, command, endpoint, realtime topic or derived-data table without them is not done (reviewer P1/P0, D-168).

## Fixtures

Org A and Org B (companies), each with owner, admin, supervisor, two agents (one scoped to a queue), collaborator,
finance; customers C1 (contacts with A and B) and C2 (only A); a removed member of A; a platform support user with
no grant and one with an active grant on one case of A; an anonymous user. Helper `tests.as_user(uid, aal)` sets
`role authenticated` and claims exactly as the API does.

## Matrix for every tenant table

| Case | Expected |
|---|---|
| Member of A selects rows of B | 0 rows |
| Member of A inserts/updates a row pointing into B (composite FK) | error |
| Removed / suspended member of A selects A | 0 rows |
| Scoped agent selects a conversation outside their queues | 0 rows |
| Collaborator selects a case without their task | 0 rows |
| Customer C2 selects B's rows | 0 rows |
| Customer selects any L1/L2 table (`internal_notes`, non-public `case_events`, `case_tasks`, staff derived rows) | 0 rows, always |
| Anonymous user selects anything not public | 0 rows |
| Platform support without a grant selects content | 0 rows |
| Platform support with a grant selects the granted case | rows, and a `support_access_reads` row is written |
| `veryheard_api` without `set role` | permission denied |
| `app.search_kb_for_agent` called with an agent version of org A while acting for org B, or with a customer-facing version | only org A's allowed public collections; never internal collections, unpublished or expired articles (D-154) |
| Any role reads `private.mfa_backup_codes`, `mfa_email_challenges`, `session_step_ups`, `account_recovery_requests`, `auth_admin_intents`, `session_revocations` | permission denied (only command functions touch them) |
| A step-up row for session S1 used by session S2 of the same user | `private.aal2()` false |
| User reads another user's `security_events` | 0 rows |

## Matrix for every command

Wrong tenant → `NOT_FOUND`; missing permission → `FORBIDDEN`; missing `aal2` where required → `MFA_REQUIRED`;
wrong state → `INVALID_STATE`; replay with the same `client_id` → original row; events written exactly once.

## Layer tests (D-122)

- Every customer-facing view (`my_*`, `case_public_timeline`, `public_business_profiles`) returns no L1/L2 data
  for any fixture.
- Derived rows: inserting a summary from sources {L0, L1} stores `l1_internal`; property test over random source
  sets.
- Retrieval functions for customer capabilities never return ids of L1/L2 sources.
- Realtime: customers cannot join `:staff`, `:restricted`, `org:*`, `membership:*` topics (policy tests with
  `realtime.topic()` set).
- Push payload builder: for every notification kind, customer payloads contain no note text; work payloads contain
  no message or note text.
- API: response serializers of customer endpoints are checked against a deny-list of L1/L2 field names; a lint rule
  forbids importing staff modules in customer modules.

## API repetition

The key cases run again through HTTP in `apps/api/tests/test_isolation.py` (one test per endpoint family), so a
mistake in the per-request role switch is caught even if SQL is right.
