# Veryheard

**Customers describe a problem once; Veryheard gets it to the right company and keeps it moving.**
Veryheard (`veryheard.com`) is a customer resolution network:

- a **free customer app** — web (PWA) and Flutter for iOS and Android — whose front door is
  **Veryheard AI**: it finds the company, drafts the case and hands it over, even when the company is not
  on Veryheard yet;
- a **paid company workspace** that turns conversations into cases with one owner, workflows, service
  targets, escalation and honest updates; staff also work from the same app in *work mode*;
- a **platform console** for Veryheard staff, who govern the network without reading tenant content;
- a **BPO workspace** (Phase 3) for outsourced support teams working under time-bound grants.

Launch: global markets first (D-117). Security and privacy are the first requirement, not a phase.

## Stack

| Layer | Choice |
|---|---|
| Database, auth, realtime, storage, vectors | Supabase: Postgres 17 + RLS, Auth (asymmetric JWT keys), Realtime private channels, Storage, Queues (pgmq), `pg_cron`, Vault, pgvector |
| Business API | Django 6.1 + Django REST framework on Vercel Functions (Python 3.14) — `/v1`, OpenAPI 3.1 contract-first |
| Web apps | Next.js 16 (customer PWA, workspace, console) on Vercel |
| Mobile | Flutter 3.50 (iOS, Android) |
| Edge functions | Supabase Edge Functions (Deno): auth hooks and webhook ingestion only |
| AI | Multi-provider gateway in Django with failover (Anthropic, OpenAI, Google, Mistral candidates); pgvector |
| Payments | Stripe Billing, Checkout, Customer Portal, Tax, Meters |
| Maps | Google Maps Platform (Places API (New), Geocoding, Maps SDKs) |
| Edge security | Cloudflare (DNS, DNSSEC, Turnstile, Access, R2 backups) + Vercel Firewall |
| Delivery | GitHub Actions, Vercel, Supabase CLI; Claude Code builds, its `reviewer` subagents review, Gordon merges (D-191) |

## Start here

- Agents: `AGENTS.md` (shared rules), `CLAUDE.md` (Claude Code), then `docs/README.md`.
- People: `docs/product/vision-and-boundaries.md`, then `docs/delivery/roadmap/README.md`.
- First-time machine setup: `docs/delivery/runbooks/local-setup.md`.
- Security reports: `SECURITY.md`.

## Status

Documentation complete (2026-11-25). No application code yet; milestone `M0` builds the foundation
(`docs/delivery/roadmap/m0.md`).
