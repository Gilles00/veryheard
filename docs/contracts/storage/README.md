# Storage contract

All buckets are private (except `public-assets`); clients have **no** read or write policies on
`storage.objects` and transfer bytes only through signed URLs issued by the API (D-111).

## Buckets

| Bucket | Holds | Path | Who gets URLs | Retention |
|---|---|---|---|---|
| `attachments` | Message, note, case-information and intake-photo files | `{org_id}/{conversation_id or case_id}/{attachment_id}/{file}` | Anyone who can see the owner row (RLS-checked read first); sensitive files: restricted-note access only | Follows the owner |
| `verification-evidence` | Premises videos, supporting documents | `{org_id}/{request_id}/{file}` | Submitting org's owner (write once), trust reviewers (read) | 12 months after the decision |
| `public-assets` | Logos, covers, customer avatars, widget assets | `{org_id or user_id}/{asset_id}.{ext}` | Public read (CDN); written only through API uploads | Until replaced or the account is deleted |
| `exports` | Data downloads and company exports | `{user_or_org_id}/{job_id}.zip` | The requester only | 7 days |

## Upload flow

1. `POST /v1/uploads` `{ owner_kind, conversation_id | case_id, mime, size_bytes, file_name, client_id }` →
   command `app.create_upload` validates type, size, owner visibility and quotas, inserts `attachments`
   (`scan_status = pending`) → the API signs an upload URL for the path (5 minutes).
2. Client uploads with `uploadToSignedUrl(path, token, file)` (supabase-js / supabase_flutter).
3. `POST /v1/uploads/{id}/confirm` → command `app.confirm_upload` checks the object exists and its size, emits
   `attachment.uploaded` → `scan` job: magic-byte type check, malware scan (Q-012), re-encode images without
   metadata, set `scan_status`.
4. The attachment id can be passed to `send_message`, `submit_case_info`, notes or drafts; the command refuses
   `blocked` files and (for customers) `pending` ones older than 2 minutes.
5. Download: `GET /v1/attachments/{id}/url` → 5-minute signed URL; never cached on disk by clients.

Device-side preparation: images resized to max 2048 px long edge, JPEG/WebP quality ~80, HEIC converted;
limits: images ≤ 10 MB, documents ≤ 20 MB; allowed types in `docs/features/conversations/attachments.md`.

## Storage events

Bucket changes are created by migrations (buckets, size limits, allowed MIME types at the bucket level as a
second guard).
