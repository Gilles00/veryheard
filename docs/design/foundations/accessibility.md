# Accessibility (D-044)

Target: WCAG 2.2 AA on web and the platform equivalents on Android and iOS; this also supports European
Accessibility Act duties (`docs/product/markets-and-compliance.md`).

Every interactive element has a label; icon buttons have names; status pills include text; message bubbles read
"Fernway, 2:05 pm: …"; focus order follows reading order; sheets trap focus and close on Escape / back;
nothing requires a gesture without an alternative; animations respect reduced motion.

## Checklist for every frame

Contrast per docs/design/foundations/tokens.md; text at 200% does not clip (show one frame); every icon button has a label in the
annotation; status never by colour alone; touch targets ≥ 44pt / 48dp; focus order annotated on forms and
sheets; motion has a reduced-motion alternative; images of text avoided.

## Engineering checks

- Web: automated axe checks in Playwright for every screen test; keyboard-only journey per role.
- Flutter: `meetsGuideline` tests (tap target size, text contrast, labelled tap targets) in widget tests;
  manual TalkBack and VoiceOver pass before each store release.
- Text scaling: 200 % on web and the largest OS text size on mobile without loss of content or function.
