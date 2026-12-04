# Sign-in and account

Rules: `docs/features/identity-and-membership/README.md`, `docs/features/privacy-and-data-rights/README.md`,
`docs/features/trust-and-safety/README.md`.

## Entry and sign-in

**C00 Splash** — P0. Logo on white; nothing else. Max 1 second on warm start.

**C01 Welcome** — P0. One screen (not a carousel): headline ("Reach companies. Get things resolved."), three
short value lines with icons (talk to verified companies · follow every case · know what happens next),
(archived by D-087; sign-in is now C02 with Apple, Google or email, D-094). Link: "How Veryheard uses your data". Skipped
when the customer arrived from a company link (they go to C07).

**C02 Sign up or sign in** — P0 (D-094, D-171). One flow: the first sign-in creates the account, so the customer owns
their chats and cases and gets replies by push and email even when the company's staff are offline or they leave the
chat. Read at the top, act at the bottom: "Sign up or sign in" and "One account to follow every chat and case. Use
your email, Google or Apple. We never ask for your phone number." (Figma `9:57`, updated 2026-11-28); at the bottom, the terms line, then three equal buttons
*Continue with Apple*, *Continue with Google*, *Continue with email* (order by platform, D-094) and *Can't sign in?*.
Once a customer has added a passkey (D-164, behind `passkeys_enabled`), the email field offers it through the
system's passkey autofill and a quiet *Sign in with a passkey* link sits under the buttons; there is no fourth
big button, so the three buttons stay equal (D-094). Drawn in Figma (draft, 2026-11-28).
The build uses the official Apple and Google buttons. Email path: "What's your email?", email field, `Send code`,
*Use Google or Apple instead*. States: invalid email, sending, rate limited, provider cancelled, provider error.

**C03 Enter code** — P0. Six-cell `OtpInput`, autofill, paste, "Check your email", "Sent to stanley.l@gmail.com · Change", resend
countdown (30 s, then `Resend code`), "Use Google or Apple instead". States: wrong code, expired, too many tries, verifying.

**C09 Two-step check** — P1 (D-164). Only for customers who turned on two-step sign-in. After Apple, Google or the
email code: "Confirm it's you" with the last method used: *Use your passkey*, or the six-cell `OtpInput` for an
authenticator code. *Try another way* → other methods and *Use a backup code*; *Can't use any of these?* → C06.
States: wrong code, too many tries (15-minute pause), passkey cancelled, verifying. Drawn in Figma (draft, 2026-11-28).

**C04 Your name** — P0 (D-174). First sign-up only: one field, *Your name* (prefilled from Apple or Google), and
`Continue`. Nothing else is asked: no phone, no location, no photo; preferred name, photo and language are in C71
(language follows the device). Figma `9:171` (updated 2026-11-28).

**C05 Notifications primer** — P0. Shown after the first message is sent (not at first launch): why
notifications matter ("Know the moment a company replies or your case moves"), `Turn on` → OS prompt,
`Not now`. Web variant for iPhone explains "Add to Home Screen" first.

**C06 Can't sign in** — P0. Use another sign-in method you added (Google, Apple, email code) → can't get into your
email: sign in with Google or Apple, then change the email → otherwise a short form to contact
Veryheard support (opens a conversation with Veryheard's own support account once signed in on another method).
**Lost your two-step method** (D-165, D-173; C06 `27:1157`): use a backup code; otherwise *Recover with your email*:
a 6-digit code to the sign-in email lets the customer in at once, then C74b or C74a to set up a new method; an email
with *This wasn't me* goes to the account.

**C07 Arriving from a company link** — P0. The QR / link landing for someone not signed in: company header
(logo, name, verified badge, open now), welcome line from the company, primary `Message Fernway` → C02 → C03
→ C04 → straight into C30 with that company. Secondary: "What is Veryheard?" sheet. Web variant also offers
"Open in the app" when installed (C91).

**C08 Update required / maintenance** — P0. Force-update screen (app version below minimum, D-060): message and
store button, no way past. Maintenance banner variant for other screens.

## Help and safety

**C60 Help & safety** — P0. Rows: How Veryheard works · What "verified" means · Report a scam or fake business ·
Report abuse · Can't sign in · Contact Veryheard support (a conversation with Veryheard's own support) · Safety
tips. An emergency notice: "Veryheard isn't an emergency service." with the local emergency number set per market.

**C61 Report a problem** — P0. Category → details → evidence → submit → reference number. Used by C12, C25, C33.

**C62 My reports** — P1. Reports with status (Received, Under review, Closed) and outcome note.

## Account and settings

| ID | Screen | Phase | Contents |
|---|---|---|---|
| C70 | Account | P0 | Profile card (avatar, name, email), rows to C71–C79, Help & safety, Sign out, app version |
| C71 | Profile | P0 | Display name, preferred name, avatar, email (change with a code), the sign-in method in use. No phone (D-095) |
| C72 | Notifications | P0 | Push and email switches per category (no SMS, D-095) (messages, case updates, reminders, safety), quiet hours, muted companies list |
| C73 | Privacy & data | P0 | What companies can see (list per company with shared fields), consent history, `Download my data`, `Delete my account` (→ C77), profile visibility |
| C74 | Security & devices | P1 | D-164, D-166. In order: *Passkeys* (list, *Add a passkey*, rename, remove), *Two-step sign-in* (off by default; authenticator apps; *Turn on*), *Backup codes* ("8 of 10 left", *Show new codes*), signed-in devices with last active and *Sign out other devices*, *Login activity* with *This wasn't me*. Figma `33:3069` (updated 2026-11-28) |
| C74a | Add a passkey | P1 | System passkey sheet, then name it ("iPhone"); first method → C74c. Figma: draft |
| C74b | Set up an authenticator app | P1 | QR code (on a phone: *Open in authenticator app* and *Copy key*), six-digit check, name it; first method → C74c. Figma: draft |
| C74c | Backup codes | P1 | Ten codes shown once, *Copy*, *Save to Files* / *Download*, "I've saved them". Figma: draft |
| C75 | Accessibility & display | P1 | Text size (follows the OS by default), reduce motion, higher contrast |
| C76 | Blocked & safety | P0 | Blocked companies with `Unblock`, My reports (C62), safety centre link |
| C77 | Account | P0 | Sign-in methods (Apple, Google, email: add or remove, at least one kept), deactivate, **delete account** (required by Apple and Google): explains the 30-day grace period and what companies keep under their own records, confirm by signing in again |
| C78 | Language | P0 | List of languages (English only at first) |
| C79 | About & legal | P0 | Terms, privacy notice, licences, version, `Rate the app` (mobile) |

## v3 additions

- **Age confirmation** at first sign-in: "I'm 16 or older" (Q-029); no date of birth stored.
- **Sign-in bot check**: Turnstile on web and in the apps before an email code is sent after the second
  request, and before any anonymous session (D-120).
- **Sessions (C74)**: list of signed-in devices with *Sign out* per device and *Sign out other devices*.
- **Data download (C73)** and **Delete account (C77)** follow `docs/features/privacy-and-data-rights/README.md`.

## API used

Supabase Auth (Apple, Google, email OTP, anonymous with Turnstile, passkeys behind `passkeys_enabled`, TOTP
factors), then `GET /v1/me`, the `/v1/me/security*` endpoints listed in
`docs/experiences/company-workspace/sign-in-and-security.md`, `PATCH /v1/me`,
`GET/PUT /v1/me/notification-preferences`, `POST/DELETE /v1/me/devices`, `GET /v1/me/sessions`,
`POST /v1/me/data-export`, `POST /v1/me/deletion`, `DELETE /v1/me/deletion`.
