# V1 implementation handoffs

V1 is M0–M14, web PWA first (D-176). Flutter/native push (M25) and the external read-only MCP proposal are not launch dependencies. This file defines sequencing and acceptance; it does not mark anything implemented.

1. **Foundation, M0.** Use the private GitHub repository, review branches and synthetic dev/staging data. Record Supabase role grants, pooled caller identity, Vercel streaming/fallback and read latency in the existing M0 spike table. No live deployments in this handoff.
2. **First vertical slice, M1–M4.** A synthetic customer finds a published company, starts a chat, gets a case, receives a photo request, uploads through the attachment contract and sees only an authorised timeline update. Repeat as another tenant and a staff member without access. Run API and DB isolation tests before UI sign-off. M1 owns industries; M2 references them.
3. **Reliable operations, M5–M6.** Verify working-time timers, idempotent escalation and notification delivery end to end. Brevo authentication/security email starts in M1; M6 adds operational delivery, preferences and bounce handling. M6 uses VAPID, not Firebase.
4. **Assist and reach, M7–M11.** Qualify route/model/data terms (Q-037) and prove safe human fallback. For M7 moderation, start with a private review queue that exposes only redacted, role-scoped references; do not depend on the full S04 UI. M13 owns the review console and operator actions. Until M12, M11 uses explicitly synthetic, non-billable entitlements and credits via the contract below. Never treat test credits as commercial entitlement.
5. **Billing, governance and launch, M12–M14.** M12 replaces test entitlement fixtures with Stripe-derived business state, M13 takes over moderation review, and M14 records per-market release evidence. No market release is implied by a merged PR.

## Two early interface handoffs

- **Moderation (M7.7 → M13.4):** define a versioned internal handoff with flag ID, organisation/visibility scope as applicable, label, severity, restricted target reference, safe reason code, timestamps and state. No raw content is copied into a general queue. Use stable event identity for retry/deduplication. M7 stages flags for authorised review in synthetic environments; M13 adds staff-only S04 actions, access checks and audit. If no approved review flow operates, keep customer-facing moderation handling conservative and do not auto-block.
- **Entitlements (M11.10/M11.13 → M12.1/M12.5):** retain the `private.entitlements` SQL boundary. The consumer needs plan identity, eligible capability, agent limit, available credit state and billing attribution. Use deny-by-default for missing/unknown inputs. Before M12, synthetic fixtures only; after M12, assert no fixture path in staging/production configuration and validate against the Stripe mirror. Company-key calls do not appear as Veryheard credits.

## One work item is not one milestone

The work-item indexes cover every roadmap row. A row-level handoff that combines migration, RLS and commands is an umbrella; split those into separate PR-ready children before writing SQL (D-052). Each child needs exact contract path/operation, actor and negative permission tests, migration/deploy order, fixture, and acceptance evidence. Confirm Ready for dev in Figma before UI work (D-161). Open questions with an explicit gate remain unresolved unless Gordon records a decision.

## Accounts by earliest need

| When | Account or evidence | Gate |
|---|---|---|
| M0 | GitHub, Supabase dev, Vercel preview/staging, Cloudflare; Sentry and review tooling for applicable M0 items | Baseline and deployment proof, not local doc review |
| M1–M2 | Brevo sender domain and provider sign-in setup; Google Maps restricted keys for Places | Staging auth email and Maps integration; local fixtures may run |
| M6 | VAPID keys, secure PWA origin, test subscription | PWA push, no Firebase required |
| M7–M11 | Approved AI routes/data terms; provider sandbox credentials; Meta business verification and route (Q-019) | The relevant capability only |
| M12–M14 | Stripe test mode first, then approved entity/bank/live setup; legal, operational and pilot evidence | Real billing and real-data pilot only |
| M25 | Firebase, native app signing and store accounts | Phase 2; not V1 |

See [market sign-off](launch/v1-market-signoff.md) and the [roadmap](roadmap/README.md).
