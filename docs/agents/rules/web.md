# Web work (customer, workspace, console, design system)

Applies when you change: `apps/customer/**`, `apps/workspace/**`, `apps/console/**`, `packages/ui/**`.

Normal model and effort (`docs/agents/README.md` › Models and effort, D-191).

## Read first

- `docs/design/figma-index/screen-inventory.md` (the index): find the screen's page, then open only that page's
  file in `docs/design/figma-index/screens/`
- `docs/design/README.md` and `docs/design/foundations/tokens.md`
- The experience doc for the app (`docs/experiences/customer/`, `company-workspace/` or `platform-console/`)
- `docs/delivery/testing/browser-tests.md`, `parity.md`, and `real-safari.md` for customer web screens

## Steps

1. Before any UI code, find the screen's Figma node ID in the index and its page file. **No node ID → stop and ask
   Gordon** (design it in Figma first, or build from existing components and tokens with his answer recorded in the
   work item). **Not marked Ready for dev → say so in the plan and wait.** Never invent a component, colour, spacing,
   radius or text style.
2. Use the Figma MCP (`get_design_context`, `get_screenshot`) for reference only; rebuild with `packages/ui`
   components and tokens.
3. Business data only through the generated API client; Supabase only for Auth, private Realtime and signed URLs.
4. No secrets in client bundles; CSP nonces stay intact; no raw HTML from users.
5. Build every state in the spec at 393 and 1440 px (and 1024 for the workspace). Run `pnpm lint`, `pnpm typecheck`,
   `pnpm test` and the Playwright smoke set with the installed Chrome. Put screenshots beside the node IDs in the PR.
6. The Flutter app has its own developer: note any parity change the mobile app needs instead of editing
   `apps/mobile`.

## Rules that apply (AGENTS.md; not repeated here)

- § 2 rules 2 (one public API), 5 (layers), 9 (secrets), 13 (screens come from Figma)
- § 4 (screenshots beside the Figma node ID)
- *Code Review Rules* › Design system; Security and privacy; Tests and parity
- Review: `reviewer` (D-191)
