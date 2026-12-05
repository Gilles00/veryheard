# Figma index

| File | Holds |
|---|---|
| `screen-inventory.md` | Index: the Figma file key, notes for every page, and which file in `screens/` holds each page |
| `screens/` | One file per Figma page with every screen and state, its node ID and status; `patterns.md` for the search, visual-language, AI and AI-first patterns and what is not designed in Figma |
| `figma-brief.md` | The design brief: product in one page, goals, file setup, foundations, workspace core screens, flows, notification copy, sample data, plan, definition of done, open design questions |

Screen specifications per experience (what each screen does) are in `docs/experiences/`; node IDs here.
When a frame changes in Figma, update its row here in the same PR as the code that follows it.

## Naming

**Pages** (keep these names; Claude Code finds frames by them):
`00 Cover` · `01 Read me` · `02 Foundations` · `03 Components` · `10 Customer – Mobile` · `11 Customer – Web` ·
`12 Widget` · `20 Workspace – Core` · `30 Flows` · `40 Research` · `90 Archive`

**Naming**

- One Figma **section** per screen, named with its ID: `C30 Conversation`.
- Frames inside: `C30 Conversation / default`, `… / first contact`, `… / offline`, `… / blocked`.
- Desktop versions on page 11 use the same IDs: `C30 Conversation / desktop`.
- Components: `Category/Name/Variant`, e.g. `Button/Primary/Loading`, `Bubble/Outgoing/Failed`.

**Variables** (exported to `packages/ui/tokens.json`, D-046)

- Collections: `Primitives` (raw colours), `Semantic` (mode `Light`; leave room for `Dark`, Q-011), `Space`,
  `Radius`, `Size`. Text styles for every row of the typography table in docs/design/foundations/tokens.md.
- Every fill, stroke, radius, gap and text style in a screen comes from a variable or style. No raw hex.

**Components**: auto layout everywhere; variants for states (default, pressed, focused, disabled, loading,
error); text properties for labels; no detached instances in screens.

**Prototype**: flows on page `30 Flows`, each starting frame named `F1 Start`, `F2 Start`, … (§11).

**Dev handoff**: mark finished sections "Ready for dev"; add annotations for behaviour (what happens on tap,
limits, errors); copy is final English text, never lorem ipsum. After approval, record node IDs in the page's file in docs/design/figma-index/screens/ (and its ID range in screen-inventory.md).
