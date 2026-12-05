# Attachments

Upload and download flow: `docs/contracts/storage/README.md`.

## Rules

- **Types** (allow-list): JPG, PNG, WebP, HEIC (converted to JPEG on the device), PDF, DOCX, XLSX; audio for
  voice notes later (Q-022). No executables, archives, scripts or HTML.
- **Sizes**: images ≤ 10 MB after on-device resize (max 2048 px long edge, quality ~80), documents ≤ 20 MB.
- **Checks**: type and size in the client, again when the upload is reserved, again after upload by magic
  bytes in the `scan` job; malware scan per Q-012 (until then `scan_status = not_scanned` and staff see a
  caution).
- **Privacy**: images are re-encoded by the `scan` job without metadata (EXIF location, device ids) before
  anyone else can download them.
- **Classification**: `normal` or `sensitive` (IDs, finance, health, disputes). Sensitive files are L2: only
  people who can see restricted notes on that case can open them.
- **Downloads**: 5-minute signed URLs from the API after an RLS-checked read; non-images download with
  `Content-Disposition: attachment`; signed URLs are never cached on disk by clients.
- **Ownership**: an attachment belongs to one owner (message, note, case information answer, verification
  evidence); visibility follows the owner's layer.
- **Retention**: follows the owner; deleted with the owner by retention and data-rights jobs (rows and
  objects in the same run, with a receipt).
- **Unsend**: deletes the objects immediately.

## Quotas (DEFAULT)

Per organisation storage by plan (Starter 10 GB, Growth 50 GB, Scale 200 GB); metered beyond (Stripe meter
`storage_gb`). Per customer: 1 GB.
