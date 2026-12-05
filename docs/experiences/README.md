# Experiences: what each user sees and can do

Screen-level specifications per experience. Business rules behind the screens are in `docs/features/`;
Figma node IDs in `docs/design/figma-index/screens/` (one file per Figma page; index in `screen-inventory.md`); the design brief (how screens were designed,
flows, sample data) in `docs/design/figma-index/figma-brief.md`.

| Folder | Experience | Apps | Screen IDs |
|---|---|---|---|
| `customer/` | Customers on web (PWA); Flutter from Phase 2 (D-176) | `apps/customer`, `apps/mobile` | C00–C99 |
| `staff-work-mode/` | Staff on their phone in the Veryheard app | `apps/customer` (`/work/*`), `apps/mobile` | A16, A30–A34 |
| `company-workspace/` | Agents, supervisors, admins, finance on the web | `apps/workspace` | A00–A43 |
| `platform-console/` | Veryheard staff | `apps/console` | S01–S14 |
| `website-widget/` | Visitors on a company's website | `apps/customer` (widget pages, `embed.js`) | G01–G05 |
| `bpo/` | BPO teams (Phase 3) | `apps/workspace` | B01–B10 |

## Rules for every screen

- Built from the shared components and tokens (`docs/design/components/README.md`, D-046); no raw values.
- Every state is built: loading (skeletons), empty, error with retry, offline, permission denied, and the
  long-text / large-number / RTL-ready variants (`docs/design/figma-index/figma-brief.md` §13).
- Every action the user can't take is hidden or disabled from `permissions[]` (never from role names), and the
  API still enforces it.
- Every string comes from the message catalogues (D-031); formats from `docs/design/foundations/copy-and-formats.md`.
- Accessibility: WCAG 2.2 AA on web and the platform equivalents (D-044).
- Web and Flutter behave the same for the same contract (`docs/delivery/testing/parity.md`) once the Flutter app is built
  in M25 (D-176); Phase 1 builds the web app only.
