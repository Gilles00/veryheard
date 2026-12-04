# V1 market sign-off (M14.6)

Copy this checklist once per candidate market. Default is **NO GO for real data** until the applicable evidence is accepted. Synthetic development and rehearsals may continue within approved environments.

Market: TBD · Release lead: TBD · Pilot organisation(s): TBD · Candidate commit/build: TBD · Decision date: TBD

Decision: NO GO until approved · Decision owner: Gordon · Rollback owner/on-call: TBD

| Gate | Evidence required | Responsible role | Status / evidence |
|---|---|---|---|
| Market and legal | Q-032, Q-016, Q-029; approved market, age policy, terms, notice, DPA, sub-processors, accessibility and data-transfer decision | Gordon / legal | Pending |
| Outreach | Per-market approval and opt-out evidence; Q-035 governs calls and SMS, otherwise keep switches off | Legal / ops | Pending |
| Identity and layers | Tenant/role matrix, privileged MFA checks, isolation evidence for web/API | Backend / reviewer | Pending |
| Privacy and files | Verified export/deletion/retention and exception flows; Q-012 scanning decision; production-safe handling | Backend / privacy | Pending |
| AI | Route approvals and data terms, scoped eval results, tested kill switch and human fallback | AI / security | Pending |
| Third parties and billing | Sandbox reconciliation proof, correct approved market currency/tax setup, live key readiness for enabled providers | Billing / ops | Pending |
| Security and recovery | Independent review completed, high-priority issues resolved, PITR/R2 restore and incident/rotation evidence | Security / ops | Pending |
| Performance and support | SLO results, alert routing (Q-041), rollback owner and rehearsal | Ops | Pending |
| Pilot | Phase 0 commitment gate, signed pilot onboarding where required, first company baseline and three-department resolution walkthrough | Product / pilot lead | Pending |

If a required gate fails, do not accept real customer data or enable its capability. During a pilot, suspend the affected feature or market for isolation failures, unsafe data processing, unverified payments or inability to recover. Use the approved rollback runbook and record owner, timestamp and residual risk. Flutter/store work is M25.
