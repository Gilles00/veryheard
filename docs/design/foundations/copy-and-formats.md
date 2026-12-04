# Copy and formats

## Copy rules

- Plain, short, honest. Never promise what the company did not promise (D-018). Use the company's name, not
  "the business", when known.
- Case labels exactly as docs/features/cases/README.md. Customer-facing words: "case" (not ticket), "message", "update".
- Sharing notice (D-008, D-095): "Fernway will see your name only." with the switch "Also share my email". Veryheard never asks a customer for a phone number; if a company needs one, the customer types it in the chat.
- Selected errors: wrong code "That code isn't right. Check it and try again."; expired code "That code has
  expired. We've sent a new one."; `RATE_LIMITED` "Too many tries. Wait a minute and try again.";
  `NOT_REACHABLE` "Fernway isn't taking messages on Veryheard right now."; send failed "Not sent. Tap to retry.";
  offline "You're offline. Messages will send when you're back."
- Empty states: Chats "No company chats yet" — "Scan a company's code, or tell Veryheard AI on Home what happened."; Cases "No cases yet.
  When a company opens a case for you, you'll follow it here."
- Chats with a company that has claimed its profile but is not verified show one neutral line under the header:
  "Veryheard hasn't checked this business yet. Never send money or PINs." (D-100)
- Full copy lives with the screens in Figma; strings go into the message catalogues (D-031).

## Display formats (both apps must match)

- Case number: `FWM-1042` (company prefix + number). Never shown without the prefix.
- Dates: today `14:05`; yesterday `Yesterday`; this week `Tue`; older `12 Nov`; other year `12 Nov 2025`; on
  details `12 Nov 2026 · 2:05 pm` (12-hour with am/pm for English). Device timezone (D-025).
- Durations: `2 h 15 min`, `3 days`. ETAs: `Expected by Fri 22 Nov`.
- Money: currency code + amount with grouping (`USD 39.00`, `GBP 1,250.00`, `EUR 89.50`).
- Phones: national format for the country (`(206) 555-0142` in the US, `0161 496 0123` in the UK). Example data: `docs/delivery/testing/demo-data.md` (D-152).
- Locale-aware: dates, numbers and money follow the user's locale through `Intl` (web) and `intl`
  (Flutter) with the patterns above as the English defaults; time zone per D-025.
- Phones: business numbers only (D-095), formatted with libphonenumber for the business's country.

## Error copy

Every API error `code` (`docs/contracts/http/README.md`) has one message in `packages/core/errors` (web) and the
Flutter `l10n` catalogue, with the same English text. Never show `detail`, raw database errors or stack traces.
