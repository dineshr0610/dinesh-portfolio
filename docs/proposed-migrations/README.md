# Proposed migrations — FOR REVIEW ONLY

They live outside `supabase/migrations/` on purpose so no tooling picks them up automatically.
Run approved ones in the Supabase SQL editor, in order.

| File | Status | Purpose | Touches existing tables |
|---|---|---|---|
| `001_cloudinary_accounts.sql` | **Applied** (as `supabase/migrations/20261130000001_…`) | Encrypted multi-account Cloudinary config | No |
| `002_media_assets.sql` | **Applied** (as `supabase/migrations/20261130000002_…`) | Registry of uploaded assets | No |
| `003_dinesh_updates.sql` | **Not needed — do not run.** The Updates pages were removed; "What I'm doing now" is stored as a JSON file in the private Storage bucket `portfolio-now` | — | No (new table) |
| `004_projects_media.sql` | Awaiting decision (optional) | One jsonb column for extra project screenshots / demo video. **Code not written yet**; needs a follow-up | Adds a column to `projects`; rows unchanged |
| `005_site_content.sql` | Awaiting approval | Editable profile / home / about text (Admin → Profile & site text) | No (new table) |
| `006_ai_knowledge_private.sql` | Awaiting approval | Stops anon-key reads of `ai_knowledge` (audit S4). No feature uses anon reads | Changes RLS/grants on `ai_knowledge`; no data change |

The app already handles 005 being absent: the Admin pages show a "run migration" message and the
public site keeps its current behaviour, so you can apply them whenever you are ready.
