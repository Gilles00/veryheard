# Screen inventory: Page 26 BPO workspace (Phase 3)

Part of the [screen inventory](../screen-inventory.md): Figma file `Gkx2Mbj290XuGr1Zfgc8J2`; the notes there apply to every page.

Page **26 BPO workspace (Phase 3)** (desktop 1440 × 900; drawn 2026-11-29, built in M20–M23). Spec:
`docs/experiences/bpo/README.md`. Six rows, top to bottom; each row reads left to right in click order with arrows,
screens numbered by row and step. Sample provider: Harborline Support Services (Halifax, Canada) with clients Fernway
Market (blue band), Brightfield Solar (green), Okanagan Orchard Growers (orange) and Parcelwise Couriers (yellow).
Components in section *BPO workspace (Phase 3)* `499:7531` on page 03: `BPO/Sidebar` (`499:10321`, one Active variant
per BPO page plus *Your account*; provider org switcher at the top) and `BPO/ClientContextBar` (`499:10394`, Band =
Blue / Green / Orange / Yellow; client name, grant details, *Switch client*; D-030). Band colours use the primitive
colour variables (blue, green, orange, yellow), never the client's brand colour. Provider pages reuse `WS/TopBar`,
`WS/PageHeader` and the rest of the workspace set; B03 and B04 are the A02 and A03 layouts inside a client context.

| ID | Screen / state | Node | Status |
|---|---|---|---|
| A15 | 1.1 Settings · BPO delegation tab (company side) | `503:1262` | draft |
| A10 | 1.2 BPO partners: grants, partner agents, partner QA (company side) | `503:1685` | draft |
| A10 | 1.3 New grant (drawer): queues, channels, case types, actions, dates, contacts | `503:2297` | draft |
| A10 | 1.4 Grant detail (drawer): scope, allocated agents, quality, *Revoke now* | `503:2579` | draft |
| A10 | 1.5 Revoke a grant (dialog): open cases to the fallback queue | `503:2832` | draft |
| B02 | 2.1 Client workspaces with a new grant offered | `504:2652` | draft |
| B02 | 2.2 Accept a grant and allocate agents (dialog) | `504:3297` | draft |
| B02 | 2.3 Give back a grant (dialog) | `504:3530` | draft |
| B01 | 3.1 Portfolio dashboard (totals per client only) | `505:4009` | draft |
| B02 | 3.2 Client switcher | `505:4525` | draft |
| B03 | 3.3 Shared inbox inside Fernway Market (client context bar) | `505:4609` | draft |
| B02 | 3.4 Switch client with an unsent draft (dialog; the draft is discarded) | `505:5384` | draft |
| B04 | 3.5 Case workbench (delegated case) | `505:5602` | draft |
| B04 | 3.6 Hand a case back to the client (`transfer_case_to_client`, dialog) | `505:6206` | draft |
| B05 | 4.1 Workforce, shifts and skills | `506:4850` | draft |
| B05 | 4.2 Allocate an agent to a client (dialog) | `506:5561` | draft |
| B06 | 4.3 SLA command centre (client policies read-only) | `506:5689` | draft |
| B06 | 4.4 Rebalance agents between clients (dialog) | `506:6408` | draft |
| B06 | 4.5 Escalate to a client (dialog) | `506:6558` | draft |
| B07 | 5.1 QA & coaching | `507:6185` | draft |
| B07 | 5.2 Review a conversation (scorecard drawer, inside Parcelwise) | `507:7784` | draft |
| B08 | 5.3 Knowledge & training (inside Fernway; client-owned material) | `507:7879` | draft |
| B08 | 5.4 Assign training (dialog) | `507:8481` | draft |
| B09 | 6.1 Reporting & contracts, service credits | `508:7092` | draft |
| B09 | 6.2 Send the monthly report (dialog) | `508:7734` | draft |
| B10 | 6.3 Provider settings · Security & attestation, provider roles | `508:7852` | draft |

Still open for Phase 2 (bpo README §5): which party pays by default, provider discovery, the minimum attestation and
whether QA reviewers may be client staff. The screens show one possible answer for each; none is a decision.
