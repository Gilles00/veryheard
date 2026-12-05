# Data: business profiles and links (M2)

Rules: `docs/features/companies-and-claims/README.md`, `docs/features/maps-and-location/README.md`.

## Tables

- `business_profiles` (tenant, one per company): `handle` (unique, lowercase), `public_name`, `logo_path`,
  `cover_path`, `description`, `industry_id`, `website`, `support_hours_calendar_id?`, `public_channels jsonb`,
  `welcome_message`, `is_discoverable` (Phase 2), `accepts_conversations`, `show_owner_first_name`.
- `industries`: seeded lookup.
- `org_links` (tenant): QR / link sources: `label`, `source_tag`, `is_active` (counts arrivals per source).
- `customer_blocks`: `user_id`, `org_id` (customer-owned; RLS own rows).
- `safety_reports`: `reporter_user_id?`, `subject_org_id?`, `subject_message_id?`, `category`, `details`,
  `evidence_paths`, `status`, `handled_by`, `outcome`, `reference_no`.

## Further tables and columns

- `branches.place_id text`, `branches.lat numeric(9,6)`, `branches.lng numeric(9,6)`,
  `branches.coords_refreshed_at timestamptz` (coordinates dropped or refreshed within 30 days, D-119).
- `business_profiles.place_id text` (primary location), `business_profiles.handle_previous text[]` with
  `handle_changed_at` (90-day redirect).
- `business_profiles.search_document tsvector` (generated) and a trigram index on `public_name`.
- `profile_embeddings` (L0) is defined in `ai-and-vectors.md`.
