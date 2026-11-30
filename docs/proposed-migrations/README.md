# Proposed migrations — FOR REVIEW ONLY

**None of these have been executed.** They are proposals from `docs/ADMIN_SUPABASE_CLOUDINARY_AUDIT.md` (§12).
They live outside `supabase/migrations/` on purpose so no tooling picks them up automatically.

| File | Purpose | Touches existing tables |
|---|---|---|
| `001_cloudinary_accounts.sql` | Encrypted multi-account Cloudinary config | No |
| `002_media_assets.sql` | Registry of uploaded assets (public_id, asset_id, account) | No |
| `003_dinesh_updates.sql` *(optional)* | Recreates the table the existing Updates API already expects | No |
| `004_projects_media.sql` *(optional)* | Adds one nullable jsonb column for project screenshots/videos | Adds a column to `projects`; existing rows unchanged |

Review each file, then tell me which to apply. Run them in order in the Supabase SQL editor (or I can prepare them as `supabase/migrations/*` once approved).
