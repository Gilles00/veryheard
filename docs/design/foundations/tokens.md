# Tokens

Direction decided by D-063 (minimal, monochrome, colour only for status and trust); values from the approved
Figma Foundations (D-064, D-065). Source of truth: Figma variables → `packages/ui/tokens.json` (D-046).

Defined as Figma variables, exported to `packages/ui/tokens.json`, generated into the Tailwind theme and the
Flutter theme (D-046). Tailwind's default palette is removed.

## Colour

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `black` | `#1C1C1C` | Primary text, primary buttons | 17:1 on white |
| `white` | `#FFFFFF` | Background, text on black | — |
| `gray-50` | `#F0F0F0` | Pills, search field, incoming bubbles, hover | black on it 15:1 |
| `gray-80` | `#E5E5E5` | Hairlines: nav bar top edge, chat header bottom edge (`border/subtle`) | — |
| `gray-100` | `#D2D2D2` | Card and chip borders (`border/default`) | — |
| `gray-300` | `#ADADAD` | Secondary text and icons on dark sections (`text/inverse-secondary`, D-163) | 7.6:1 on black, 5.6:1 on gray-800 |
| `gray-400` | `#8E8E8E` | Icons, **input borders** (`border-input`) | 3.3:1 (non-text OK) |
| `gray-500` | `#737373` | Secondary text on white (`#777777` would be 4.48:1, below AA) | 4.7:1 |
| `gray-600` | `#606060` | Secondary text on `gray-50` | 5.5:1 on gray-50 |
| `gray-800` | `#333333` | Raised surfaces and hairlines on dark sections (`bg/inverse-subtle`, `border/inverse`, D-163) | — |
| `verified-fg` / `verified-bg` | `#1D5BD8` / `#EAF1FD` | Verified badge, links, info | 5.9:1 / 5.2:1 |
| `success-fg` / `success-bg` | `#1E7A4C` / `#E7F5EE` | Resolved, met, delivered | 5.3:1 / 4.7:1 |
| `warning-fg` / `warning-bg` | `#B54708` / `#FEEBC8` | Text and icons for action needed / its soft background | 5.4:1 on white, 4.6:1 on its bg |
| `warning-solid` | `#F79009` | Bright fill with black text: Action needed pill, tracker step, chat-row dot. Never as text on white (2.35:1) | black on it 7.3:1 |
| `danger-fg` / `danger-bg` | `#B42318` / `#FDECEA` | Breached, failed to send, destructive | 6.6:1 / 5.8:1 |
| `internal-bg` / `internal-fg` | `#FFF3B0` / `#8A6100` | Internal-note composer and bubbles (workspace only) | label 4.9:1 on its bg |
| `internal-solid` | `#FAC515` | Bright fill with black text for internal markers (workspace) | black on it 10.6:1 |

In Figma the semantic names are slash paths (`bg/default`, `bg/subtle`, `bg/inverse`, `bg/inverse-subtle`, `text/primary`, `text/secondary`, `text/muted`, `text/inverse`, `text/inverse-secondary`, `text/link`, `border/subtle`, `border/default`, `border/input`, `border/strong`, `border/inverse`, `icon/primary`, `icon/secondary`, `icon/inverse`, `status/{verified,success,warning,danger,internal}/{fg,bg}`, `status/warning/solid`, `status/internal/solid`), each aliasing a primitive; web code syntax is `var(--color-<path-with-dashes>)`. Collections: Primitives, Semantic (mode Light), Space (`space/2`–`space/48`, with half steps `space/6`, `space/10`, `space/14`; D-162), Radius (`radius/xs|sm|md|lg|bubble|sheet|full`; `xs` = 4 for small marks and checkbox squares, `lg` = 24 for dialogs and panels, `bubble` for chat bubbles only), Size (`size/icon-sm|icon|touch|control|avatar|avatar-lg`). Text styles carry the token names below; effect styles `shadow/raised` (y 8, blur 24, 8% black; sheets, dialogs, drawers, the widget panel and launcher, the toggle knob) and `glass/bar`. Canvas-only text styles (`canvas/*`), print styles for the A00b posters (`poster/A4/*`, `poster/A6/*`), `wordmark/splash` and `code/snippet` (Roboto Mono) are not UI tokens. Layout grid styles: `grid/phone 4 columns`, `grid/workspace 12 columns`, `grid/customer web 8 columns`, `grid/widget 4 columns`.

Colour never carries meaning alone: every status also has a label or icon. A `#D2D2D2` input border
(1.5:1) would fail the 3:1 rule for form fields; inputs use `border-input`.

### Typography

| Style | Font | Size / line, tracking | Weight | Use |
|---|---|---|---|---|
| `display` | Bricolage Grotesque | 28 / 34, −1% | 700 | Onboarding headlines, empty-state titles |
| `title` | Bricolage Grotesque | 22 / 28, −0.5% | 700 | Screen titles |
| `heading` | Bricolage Grotesque | 18 / 24, −0.25% | 600 | Section headings, company name in headers, case title |
| `body` | Work Sans | 16 / 22 | 400 | Messages, inputs, most text |
| `body-strong` | Work Sans | 16 / 22 | 600 | Names in lists, button labels |
| `small` | Work Sans | 14 / 20 | 400 | Previews, secondary lines |
| `small-strong` | Work Sans | 14 / 20 | 600 | Emphasised secondary lines ("Brightfield Solar needs a photo from you") |
| `caption` | Work Sans | 12 / 16, 0.2% | 500 | Timestamps, pill labels, counters |
| `wordmark` | Bricolage Grotesque | 32 / 36, −1.5% | 700 | "Veryheard" wordmark |
| `emoji` | Work Sans | 24 / auto | 400 | Emoji set on their own |

Tracking is a percentage of the size, as Figma sets it (−1.5% of 32 px is about −0.5 px).

Website type (page 09, D-163). The site uses its own larger scale; titles of 22 px and below and body text of 16 px and below use the app styles above.

| Style | Font | Size / line | Weight | Use |
|---|---|---|---|---|
| `web/hero` | Bricolage Grotesque | 72 / 105%, −1.5px | 700 | Home hero headline |
| `web/h1` | Bricolage Grotesque | 44 / 110%, −0.5px | 700 | Page titles |
| `web/h2` | Bricolage Grotesque | 30 / 115%, −0.25px | 700 | Section titles |
| `web/h3` | Bricolage Grotesque | 24 / 120% | 700 | Card and step titles |
| `web/lead` | Work Sans | 20 / 150% | 400 | Intro paragraph under a title |
| `web/lead-strong` | Work Sans | 20 / 140% | 600 | Emphasised intro lines |
| `web/body-lg` | Work Sans | 18 / 160% | 400 | Long-form body on the site |
| `web/eyebrow` | Work Sans | 13 / 16, 6% tracking, upper case | 600 | Labels above titles, breadcrumbs |
| `web/wordmark` | Bricolage Grotesque | 26 / 100%, −0.5px | 700 | "Veryheard" in the site navigation and footer |

Fonts: Bricolage pinned at `opsz 14`, `wdth 100`; Flutter bundles the same files. On the web, each family falls back to `system-ui, sans-serif` while the self-hosted file loads (`packages/ui/src/theme.ts`). All sizes scale with
the OS text size; layouts are tested at 200%.

### Space, radius, elevation, motion

- Spacing scale (px / dp): 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 40, 48 (6, 10 and 14 are half steps for dense workspace parts, D-162). Screen side padding 20.
- Radius: `radius-xs` 4 (small marks, bars, checkbox squares), `radius-sm` 8 (chips, sidebar items), `radius-md` 16 (cards, inputs, sheets' inner cards), `radius-lg` 24 (dialogs and panels), `radius-bubble` 20 with
  a 6 tail corner, `radius-sheet` 32 (sheet top corners), `radius-full` (buttons, avatars, pills).
- Heights: inputs and primary buttons 48; list rows ≥ 64; touch targets ≥ 44pt / 48dp (D-044).
- Elevation: flat by default; one shadow token `shadow-raised` for sheets, the composer bar and floating buttons.
- Motion: 150–250 ms ease-out; no motion that conveys meaning alone; respect reduced-motion settings.

## Icons and imagery

Lucide outline icons (D-045), 24px default, 20px in dense rows. Company logos in a rounded square with initials fallback;
people (the customer, agents) in a circle (D-067).
Empty-state illustrations: simple line style, monochrome only (D-063), provided as SVG (web) and the same assets
for Flutter. No stock photos of people.
