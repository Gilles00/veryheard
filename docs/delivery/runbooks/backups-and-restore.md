# Backups and restore

## What is backed up

| Data | Mechanism | Retention |
|---|---|---|
| Production database | Supabase daily backups + **PITR** add-on | Per plan / PITR window |
| Production database (off-platform) | `backup.yml`: `pg_dump` (custom format, all `app`, `audit`, `private` schemas; excludes ephemeral tables) → encrypted (age) → Cloudflare R2 with object lock | 35 days daily, 12 months monthly |
| Storage objects | `backup.yml`: sync of private buckets → encrypted → R2 | Same |
| Configuration | Git (migrations, functions, workflows, docs); Vercel and Supabase settings documented in runbooks | Git history |

Auth users live in the `auth` schema; the logical dump includes it in production backups (encrypted; restore only by
Gordon).

## Restore drill (quarterly, M14.4 first)

1. Create a scratch Supabase project in the same region.
2. Restore the latest R2 dump; run `supabase test db` against it; run the smoke queries (row counts per table versus
   production metrics).
3. Restore one storage folder and download a file through a signed URL.
4. Separately, test a PITR restore to a new project (dashboard).
5. Record durations and problems in `docs/architecture/decisions/process.md` (as a dated note) and fix gaps.
6. Delete the scratch project.

## Deletion and backups

Deleted personal data remains in backups until they expire; restores re-apply deletion receipts
(`audit.deletion_receipts`) before the restored data is used.
