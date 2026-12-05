# Design

The design system shared by the customer web app, the Flutter app, the widget and the workspace.

Figma file: **Veryheard — Customer App**, key `Gkx2Mbj290XuGr1Zfgc8J2` (team "Design Projects"; D-041, D-064).
Pages: 00 Cover, 01 Read me, 02 Foundations, 03 Components, 10 Customer – Mobile, 11 Customer – Web, 12 Widget,
20 Workspace – Core, 30 Flows, 40 Research, 90 Archive.
A copy of the design notes is kept beside the Figma file (`~/Development/Figma/Veryheard`); this folder wins when
they differ.

| Folder / file | Holds |
|---|---|
| `foundations/principles.md` | Design principles (D-089) |
| `foundations/layout-and-platforms.md` | Breakpoints, layouts per platform, platform behaviours |
| `foundations/tokens.md` | Colour, typography, space, radius, elevation, motion, icons |
| `foundations/copy-and-formats.md` | Copy rules, error copy, display formats |
| `foundations/accessibility.md` | Accessibility rules (D-044) |
| `components/README.md` | Component inventory (same names in `packages/ui` and Flutter) |
| `figma-index/screen-inventory.md` | Index of the screen inventory: which file in `figma-index/screens/` holds each Figma page; open only that file |
| `figma-index/figma-brief.md` | The design brief: goals, file setup, flows, sample data, plan |

## How to use Figma while building

1. Find the screen's node ID in the inventory (§9).
2. With the Figma MCP server, call `get_design_context` (fileKey + nodeId) for layout and values, and
   `get_screenshot` to compare your result.
3. Generated code is a reference only. Rebuild with our components and tokens; never paste absolute-positioned
   output.
4. A value missing from the tokens is added to the Figma variables first, then exported (D-046), never
   hard-coded in one component.
5. When the MCP server is unavailable, use PNG exports in the gitignored `figma/` folder and say in the PR which
   values were measured.

## Tokens pipeline (D-046)

Figma variables → `packages/ui/tokens.json` → Tailwind theme (web) and a generated Dart theme
(`apps/mobile/lib/core/theme/tokens.g.dart`). No hand-copied hex values in either codebase; CI fails if the
generated files are out of date (`pnpm tokens:build`).
