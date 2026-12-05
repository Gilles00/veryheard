# Web and Flutter parity

The customer app exists twice (web and Flutter) from M25 in Phase 2 (D-176); until then only the web app exists and these
checks start with M25.1. Visuals never differ by platform; platform behaviours do
(D-043). These checks keep them the same where it matters.

## Must be identical

| Area | How it is kept identical | Check |
|---|---|---|
| API calls and models | Both use clients generated from the same contract | `pnpm codegen` leaves no diff |
| Error handling | Same code → same copy (`packages/core/errors` ↔ ARB) | Catalogue parity script: every `ErrorCode` has a message in both |
| Strings | Message catalogues with the same keys | Key parity script in CI |
| Formats (dates, money, durations, case numbers, phones) | Shared rules (`docs/design/foundations/copy-and-formats.md`); shared golden fixtures `packages/core/format/fixtures.json` used by both test suites | Both suites run the fixtures |
| Unknown enum values and `payload.type` | Neutral label / plain text | Contract tests with an injected unknown value |
| Offline outbox | Same `client_id` rules, order, retry copy | Integration tests in both |
| Deep links | Same routes from the contract | Route table test in both |
| Version gate, maintenance banner | Same `app_config` handling | Unit tests |
| Tokens | Generated from `tokens.json` | `pnpm tokens:build` leaves no diff |
| Permissions-driven UI (work mode) | `permissions[]` from `/v1/me` | Widget/Playwright tests per role |

## Platform behaviours (expected differences)

Back navigation, share sheets, pickers, permission prompts, haptics, sign-in button order (D-094), PWA install vs
store install, web push limits on iPhone (`docs/design/foundations/layout-and-platforms.md`).

## Process

A PR that changes customer behaviour on one platform either changes the other in the same PR or opens the matching
work item and links it; the PR template asks which.
