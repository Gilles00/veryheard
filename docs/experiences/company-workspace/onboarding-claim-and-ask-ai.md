# Workspace: company sign-up, onboarding, taking over a profile, and Ask Veryheard AI

Rules: `docs/features/companies-and-claims/README.md`, `docs/features/veryheard-ai/README.md` → Ask Veryheard AI
in the workspace.

## A00 Onboarding and setup checklist `/o/[org]/setup` (M1, M2, M10)

Wizard for a new owner (signed up, D-170, or invited): company details (display name, country, timezone, currency) → public profile
(logo, handle, description, hours) → invite teammates → case types and service hours (starter SLA, docs/features/service-levels/README.md)
→ your link (`veryheard.com/c/<handle>`), QR code, poster and counter card download, widget snippet (Figma draws
all five steps, page 20 row 2). Checklist (from `org_setup_status()`): owner MFA on,
profile complete, at least one agent active, a case type, business hours, a published workflow (default
created automatically), a channel live (native link counts), verification requested (Phase 2). **A00b**: QR
poster and counter card as PDF (A4, A6), each with its `org_links` source tag. **Finish setup** checks the required
items: when all are done, setup is marked complete, the banner goes, profile edits go live, invitations are sent and
"Setup is done" lists what happened plus optional next steps (Verified badge, website chat); when one is missing
(for example the owner's two-step sign-in), "One thing left" offers it.

## A23–A25 Create a company account `work.veryheard.com/sign-up` (D-170)

Drawn on page 20 row 0a (draft, 2026-11-28; node IDs in the screen inventory). Rules: `docs/features/companies-and-claims/README.md`
› Company sign-up.

- **A23 Your account**: "Bring your customer support to Veryheard", *Continue with Google*, *Continue with Apple*,
  work email with password (or *Email me a code*), Turnstile, terms. No passkey here: passkeys sign in to an existing
  account and are added in A54 (D-175). *Already have an
  account? Sign in* (A50). States: email already has an account (sign in instead), too many sign-ups, verifying.
- **A24 Your business** (D-174): business name, country, business address (Places autocomplete), business phone, industry,
  your role, website (optional); *Continue*. Address and phone are required.
- **A25 Is this your business?**: the matching profiles (name, area, "4 customers waiting" or "On Veryheard"), *This is
  my business* (→ A21 ownership check → A22), *Not mine, create a new profile* (→ A54 → A00); for a profile with an
  owner: "Ask its owner to invite you" and *This isn't right*. When nothing matches, A25 is skipped.
Linked from the website (W04 *For business*, W11 *Pricing*, W13) and the workspace sign-in (A50).

## A20–A22 Take over a profile customers created `work.veryheard.com/claim/[token]` (M8–M9; inside sign-up since D-170)

Public until sign-in. **A20** landing from a case link (sent after the verification call, D-077): company name and initials, "N cases waiting" (case types and
dates only), the three steps, masked contact, *Sign up and reply* (→ A23, then straight to A21) and *This isn't my business*. **A21** choose how to confirm: a code by text to the number confirmed on the
call, or by email to an address at the listing's website domain; then the code and the claimant's role. No
registration number or documents (D-100). **A22** you're in: the waiting cases, *Read and reply*, *Add your logo
and opening hours*. The takeover is immediate: the owner sets up two-step sign-in (A54) and lands in A00 with the profile prefilled from customer reports
and the waiting cases in the inbox. Rules: `docs/features/veryheard-ai/README.md` §3.3. Figma: page 20.

- The landing (A20) requires a Turnstile check before *Sign up and reply*; where texts are not allowed in
  the market (D-127), A21 offers the work-email code only, and "Can't use either? Get help" opens Veryheard
  support.

## A40–A43 Ask Veryheard AI: set up and change by describing it (D-106)

**A40** setup can start with *Tell us how <company> works*: a free-text prompt (voice and an attached document
allowed), suggestion chips and *Set it up step by step instead*. **A41** the suggested setup: a checklist of
proposed changes (branches and hours, case types, workflows from the industry template, approvals, service
targets, queues), each with *Edit*, a prompt for further changes, *Apply N changes*. Applying continues to setup
step 5 (link and QR code). **A42–A43** on every page, the *Ask AI* button at the top right opens a collapsible right panel that pushes
the page over (D-107): the page it works on, the person's request, the proposal as before → after, *Apply* /
*Discard*, and a prompt for the next change. Rules:
proposals only; workflow changes land in a draft; role and two-step checks as if the person made the change; no
plan, payment or delete actions; configuration only, never customer content; audited "with Veryheard AI".
