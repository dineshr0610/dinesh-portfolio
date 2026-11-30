# Admin, Supabase & Cloudinary Media Management Audit

_Phase 4 · 2026-11-30 · **Read-only audit.** No code, schema, data, configuration or Cloudinary assets were changed._

**Legend:** **VERIFIED** = confirmed by reading code or by read-only queries against the live Supabase project · **UNVERIFIED** = could not be confirmed with the access available · **PROPOSED** = future design, awaiting approval.

**Account separation (per instruction):** this audit used only the portfolio's own `.env` credentials, server-side and read-only, never printed. Nothing here is tied to the developer's Claude account. Every future Cloudinary account will be entered manually in Admin by the site owner and stored server-side only.

> **Implementation status (2026-11-30): phases 1–3 approved and implemented.**
> - Migrations 001 and 002 were copied to `supabase/migrations/20261130000001_cloudinary_accounts.sql` and `…02_media_assets.sql`. **They have not been run.** Run them in the Supabase SQL editor; until then the new admin screens show a "table is missing" message.
> - The master key env var is **`NUXT_CLOUDINARY_MASTER_KEY`**: read at runtime and never baked into build output. It has been generated into local `.env`. Add the same name and value in Vercel (Production + Preview).
> - Server: `server/utils/cloudinary/{crypto,accounts,check}.ts`; routes under `server/api/admin/cloudinary/accounts/**` and `server/api/admin/media/{sign,register}.post.ts`.
> - UI: `/admin/media/accounts`, `/admin/media/upload`, `components/admin/MediaUploader.vue`. Form integration (phase 4) is not done yet: copy the URL from the upload page into forms.
> - Upload-response signatures are **not** verified (undocumented by Cloudinary). Instead, `register` confirms each asset via `GET resources/<type>/upload/<public_id>`.

**How the database was inspected:** PostgREST OpenAPI description (columns, types, defaults, primary keys, exposed RPCs), `HEAD … Prefer: count=exact` row counts, hostname-only summaries of media URL fields, and anon-key read probes. **Not available:** SQL-level catalog access (`pg_policies`, `pg_indexes`, triggers, constraint definitions). Those items are marked UNVERIFIED, and §2.4 gives read-only SQL you can run in the Supabase SQL editor to complete them.

---

## 1. Existing Admin architecture (VERIFIED)

### 1.1 Authentication & authorization

| Layer | File | Behaviour |
|---|---|---|
| Login | `app/pages/admin/login.vue` | Supabase email + password (`supabase.auth.signInWithPassword`) |
| Client route guard | `app/middleware/admin.ts` | **Client-only** (`if (process.server) return`). Signs out and redirects if the user is not in the allowlist |
| Server guard A | `server/api/admin/_guard.ts` | `serverSupabaseUser` → 401 if none, **403** if the email isn't allowlisted |
| Server guard B | `server/utils/admin.ts` (auto-imported) | Same check, but returns **401** for both cases |
| Allowlist | Hard-coded in **three** places (middleware, `_guard.ts`, `utils/admin.ts`) | 2 admin emails |

Guard A is used by ai-knowledge, answer, gallery, questions, reindex, social-highlights, timeline and updates. Guard B is used by projects and achievements. **Every** admin API route calls a guard (VERIFIED: 35/35).

### 1.2 Admin pages, forms and API calls

| Section | Pages | Form fields (v-model) | API calls |
|---|---|---|---|
| Dashboard | `admin/index.vue` | — | — |
| Projects | `projects/{index,create,[id]}.vue` | title, short, long, techString→`tech[]`, demo, repo, **image**, started_at, ended_at, ongoing, published | `/api/admin/projects{,/create,/update,/delete}` |
| Achievements | `achievements/{index,create,[id]}.vue` | title, short, long, type, achieved_at, **image_url**, link_url, tags_input→`tags[]`, **media_type / media_src / media_poster**→`media` jsonb, published | `/api/admin/achievements{,/create,/update,/delete,/publish}` |
| Timeline | `timeline/{index,create,[id]}.vue` | title, subtitle, description, date, **image**, tags, published | `/api/admin/timeline{,/create,/update,/delete}` |
| Gallery | `gallery/{index,create,[id]}.vue` | title, description, type (image/video), **src**, **poster**, tags, published, published_at | `/api/admin/gallery{,/create,/update,/delete,/publish}` |
| Social highlights | `social-highlights/{index,create,[id]}.vue` | platform, title, embed_html, published | `/api/admin/social-highlights{,/create,/:id GET/PUT/DELETE}` |
| AI knowledge | `ai-knowledge/{index,create,[id]}.vue` | section, title, content, priority, published | `/api/admin/ai-knowledge{,/create,/update,/delete}` |
| AI questions | `questions/{index,[id]}.vue` | answer | `/api/admin/questions`, `/questions/delete`, `/api/admin/answer` |
| AI reindex | `ai/reindex.vue` | — | `/api/admin/reindex` |
| Updates (Now) | `updates/{index,create,[id]}.vue` | title, short, body, **image**, tags, published, publishedAt | `/api/admin/updates{,/create,/update,/delete}` |
| **Documents** | **No admin page** | — | Written only by the RAG indexer (`server/utils/rag/indexer.ts`) |

No admin page talks to Supabase directly. All reads and writes go through `/api/admin/*` (the only exception is `login.vue` using Supabase Auth).

### 1.3 Server operations per table

| Table | Create | Read | Update | Delete | Publish | Client used | Side effects |
|---|---|---|---|---|---|---|---|
| projects | insert (field allowlist) | select | update (allowlist) | **soft**: `published=false` | via update | service role | `syncRagRecord` |
| achievements | insert (allowlist, validates title/short/type/achieved_at) | select | update | **hard** delete | `/publish` toggles | service role | `syncRagRecord` |
| timeline | insert (allowlist) | select | update (incl. `media`, `order_index`) | **hard** delete | via update | service role | `syncRagRecord` |
| gallery | insert (validates title/type/src) | select | update | **hard** delete | `/publish` | service role | `syncRagRecord` |
| social_highlights | **`insert(body)`, raw body** | select | **`update(body)`, raw body** | hard delete | via update | **user session (RLS-subject)** | `syncRagRecord` |
| ai_knowledge | insert (validates section/content) | select | partial update | hard delete | via update | service role | `syncRagRecord` |
| ai_unanswered_questions | public `/api/ask` inserts (`status='pending'`) | select | answer → `admin_answer`, `status='answered'` (+ emails asker); reopen → `pending` | **soft**: `status='deleted'` | — | service role | `indexOne` / `syncRagRecord` |
| documents | indexer insert | RAG retrieval (`match_documents` RPC) | — | indexer delete (stale chunks) | — | service role | — |
| dinesh_updates | insert | select | update | delete | — | service role | **table does not exist** |

### 1.4 Validation & error handling (VERIFIED)
- Client: HTML `required` attributes; comma-split tag/tech strings; errors shown via `alert()`.
- Server: minimal required-field checks on some routes. Supabase error messages are returned verbatim in `statusMessage` (admin-only exposure).
- No type, length or URL validation on media fields. Any string is accepted.

### 1.5 Upload functionality (VERIFIED: none exists)
No file inputs, `FormData`, Cloudinary SDK, upload presets or signing code exist anywhere in `app/` or `server/`. All media is entered as **pasted URLs**. Form hints say so ("Cloudinary / Unsplash / S3", "Paste an image or video URL. Uploads are not required.").

---

## 2. Supabase schema inventory

### 2.1 Tables (VERIFIED via OpenAPI + counts)

| Table | Rows | Columns (type · default) | Required | Anon readable |
|---|---|---|---|---|
| **projects** | 3 | id uuid PK `gen_random_uuid()` · title text · short text · long text · tech text[] · **image text** · demo text · repo text · published bool `true` · created_at/updated_at timestamptz `now()` · started_at date `CURRENT_DATE` · ended_at date · ongoing bool `true` | id, title, short, long, tech, started_at | yes (3) |
| **achievements** | 10 | id uuid PK · title · short · long · type text · achieved_at date · year int · **image_url text** · link_url text · **media jsonb** · tags text[] · published bool `true` · created_at/updated_at | id, title, short, type, achieved_at | yes (10) |
| **timeline** | 9 | id uuid PK · title · subtitle · description · date date · year int · order_index int `0` · **image text** · **media jsonb** · tags text[] · published bool `true` · created_at/updated_at | id, title, description, date | yes (9) |
| **gallery** | **1** | id uuid PK · title · description · type text · **src text** · **poster text** · tags text[] · order_index int `0` · published bool **`false`** · published_at timestamptz · created_at/updated_at | id, title, type, src | yes (1) |
| **social_highlights** | 2 | id uuid PK · platform text · title text · embed_html text · published bool `true` | id, platform, embed_html | yes (2) |
| **ai_knowledge** | 7 | id uuid PK · section text · title text · content text · priority int `0` · published bool `true` · created_at/updated_at | id, section, content | **yes (7)** |
| **ai_unanswered_questions** | 10 | id uuid PK · question text · user_email text · ai_confidence text `'low'` · status text `'pending'` · admin_answer text · created_at · answered_at | id, question | **no** (0 visible) |
| **documents** | 53 | id uuid PK · source text · source_id text · title text · text_content text · metadata jsonb · embedding vector(1536) · created_at | id, source, text_content | **no** (0 visible) |
| dinesh_updates | — | **Does not exist** (the public `/api/public/updates` returns 500; admin Updates pages cannot work) | — | — |

> ⚠️ **Gallery count:** the brief says the gallery has **four** records. The live project has **one** row in total (counted with the service-role key, so unpublished rows are included). Its image is hosted on `i0.wp.com`, not Cloudinary. Nothing was changed. Please confirm whether the other three exist in a different Supabase project or were removed.

### 2.2 Keys, relationships, functions
- **Primary keys:** every table has `id uuid` with `gen_random_uuid()` (VERIFIED).
- **Foreign keys:** none exposed between content tables (VERIFIED by absence of `<fk>` notes). `documents.source`/`source_id` is a logical, non-enforced link to content rows.
- **Exposed RPCs:** `is_admin`, `match_documents` (VERIFIED). The repo's migrations also define `search_documents_keyword`, and the RAG code calls it, but **it is not exposed** in the API schema (UNVERIFIED whether it exists with restricted grants. RAG is out of scope and was not touched).
- **Indexes** (from repo migrations, UNVERIFIED on the live DB): `documents (source, source_id)`, ivfflat on `embedding`, `lower(title)`, GIN tsvector, unique logical-chunk index.
- **Triggers / CHECK constraints / RLS policies:** **UNVERIFIED** (need SQL access; see §2.4).

### 2.3 Media fields & where the media actually lives (VERIFIED, hostnames only)

| Table.field | Shape | Current hosts |
|---|---|---|
| projects.image | text URL | `res.cloudinary.com` ×3 |
| achievements.image_url | text URL | `res.cloudinary.com` ×10 |
| achievements.media | jsonb `{type, src, poster}` | `res.cloudinary.com` ×8, empty ×2 |
| timeline.image | text URL | `res.cloudinary.com` ×3, `images.pexels.com` ×1, `www.mitindia.edu` ×1, `img.jagranjosh.com` ×1, empty ×3 |
| timeline.media | jsonb | empty ×9 (column exists, **not editable in admin form**) |
| gallery.src / poster | text URL | `i0.wp.com` ×1 / empty ×1 |
| social_highlights.embed_html | HTML string | `www.linkedin.com` iframes ×2 |

All Cloudinary media currently belongs to **one** cloud: `dxvdy9bza` (a public identifier that appears in every delivery URL). No public IDs or asset IDs are stored anywhere. Only delivery URLs.

### 2.4 Read-only SQL to complete the inventory (run yourself in the Supabase SQL editor)
```sql
-- RLS status and policies
select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r';
select schemaname, tablename, policyname, roles, cmd, qual, with_check from pg_policies where schemaname = 'public';
-- Indexes, constraints, triggers
select tablename, indexname, indexdef from pg_indexes where schemaname = 'public';
select conrelid::regclass, conname, pg_get_constraintdef(oid) from pg_constraint where connamespace = 'public'::regnamespace;
select event_object_table, trigger_name, action_timing, event_manipulation from information_schema.triggers where trigger_schema = 'public';
-- Function bodies (is_admin, search_documents_keyword)
select proname, pg_get_functiondef(oid) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('is_admin','search_documents_keyword','match_documents');
```

---

## 3. Existing media workflow (VERIFIED)
1. Owner uploads manually in the Cloudinary console (cloud `dxvdy9bza`).
2. Copies the delivery URL.
3. Pastes it into a text field in Admin → stored as a plain URL.
4. The public site renders the URL. Since Phase 1, Cloudinary URLs are transformed client-side by `cld()` (`f_auto,q_auto,w_*`) without changing the stored value.

## 4. Admin → database map

| Admin section | Supabase table | Media fields | Current upload method | Proposed upload method |
|---|---|---|---|---|
| Projects | projects | `image` | Paste URL | Uploader → `secure_url` into `image` (paste still allowed) |
| Achievements | achievements | `image_url`, `media.{src, poster}` | Paste URL | Uploader for certificate image (`image_url`) and media (`media.src`; video poster `media.poster`) |
| Timeline | timeline | `image`, `media` (jsonb, not in form) | Paste URL (image only) | Uploader for `image`; **expose existing `media`** field in the form (no schema change) |
| Gallery | gallery | `src`, `poster`, `type` | Paste URL | Uploader sets `src` + `type` from `resource_type`; video poster auto-derived or uploaded |
| Social highlights | social_highlights | `embed_html` | Paste embed HTML | No upload (third-party embeds); add sanitization |
| AI knowledge | ai_knowledge | — | — | — |
| AI questions | ai_unanswered_questions | — | — | — |
| Documents | documents | — | Indexer only | Not editable by design (derived data) |
| Updates | dinesh_updates (**missing**) | `image`, `media` | Paste URL | Blocked until the table exists (see migration 003) |

## 5. Current limitations
1. Manual Cloudinary console workflow for every asset. No public ID or asset ID retained, so assets can't be traced, reused or safely cleaned up.
2. One media slot per project (`projects.image`). No screenshots or demo video.
3. Timeline `media` and `order_index`, and Gallery `order_index`, exist in the DB and API but **aren't in the admin forms**.
4. No ordering or "featured" control for projects (home shows the first 3 by ongoing/date).
5. **Profile, skills, toolkit, education, principles and contact details are hard-coded** in `about.vue`, `index.vue`, `Footer.vue` and `public/resume.md`. They're not manageable from Admin. The résumé PDF and portraits need a redeploy to change.
6. `dinesh_updates` table is missing, so the Updates admin pages fail.
7. No client- or server-side validation of URLs, sizes or types.
8. Errors surface via `alert()`.

---

## 6. Recommended multi-Cloudinary architecture (PROPOSED)

```
Browser (Admin)                          Nitro (Vercel function)                    Supabase                Cloudinary
───────────────                          ──────────────────────                     ────────                ──────────
Accounts page ── add/edit/test/select ─▶ /api/admin/cloudinary/accounts* ──▶ cloudinary_accounts (encrypted secret)
                                          └─ test / usage ─────────────────────────────────────────▶ Admin API (Basic auth)
MediaUploader ── 1. request signature ─▶ /api/admin/media/sign (decrypt in memory, sign, discard)
              ◀─ {cloudName, apiKey, timestamp, signature, params}
              ── 2. upload file directly ─────────────────────────────────────────────────────────▶ Upload API (no Vercel body limit)
              ◀─ {public_id, asset_id, secure_url, bytes, …}
              ── 3. register ─────────▶ /api/admin/media/register ─────▶ media_assets (registry)
Form field ◀── secure_url → existing content save route (unchanged API contract) ─▶ projects / gallery / …
```

Principles:
- **Every account is an independent upload destination.** Quotas are never pooled or combined.
- **Exactly one "selected" account** is the default. The uploader can override per upload. **No automatic switching.**
- **Existing content tables are unchanged.** They keep storing URLs, so all current data and the paste-URL workflow keep working.
- The API secret is decrypted only inside server functions, per request, and never leaves the server.

## 7. Credential security strategy (PROPOSED)

| Option | How | Pros | Cons |
|---|---|---|---|
| **A. App-level AES-256-GCM (recommended)** | Encrypt `api_secret` in a Nitro util using a 32-byte master key from a **new server-only env var** (e.g. `CLOUDINARY_MASTER_KEY`, set by you in Vercel + local `.env`). Store `iv:tag:ciphertext` + `key_version` in Supabase | Trust is split: a DB leak alone reveals nothing; works on Vercel with Node `crypto`, no extra service | You manage one extra env var; rotation needs a re-encrypt script |
| B. Supabase Vault | `vault.create_secret`; read via a `security definer` function granted to service role only | No new env var | Key and data live in the same provider: a leaked service-role key exposes the secrets; harder to audit from app code |
| C. Plain env vars per account | `CLOUDINARY_1_SECRET`… | Simple | **Fails the requirement** to add accounts from Admin without redeploying |

**Recommendation: Option A.** Rules:
- The master key is never put in `runtimeConfig.public`. It's read via `useRuntimeConfig()` server keys only.
- API responses never include the secret. They return `has_secret: true` and the API key masked to its last 4 characters.
- Logs never include request bodies for account routes. Errors are mapped to generic messages.
- Lifecycle:
  - **Add:** you type cloud name, key and secret into the form over HTTPS. The server validates them with a live test call, encrypts, and stores.
  - **Update:** metadata only. The secret changes only through an explicit "Rotate secret" field.
  - **Test:** server decrypts, makes one Admin API call, records `last_test_ok/at`.
  - **Remove:** wipes the encrypted secret and sets `disabled`. The row and its media references stay, so existing URLs keep working (Cloudinary delivery doesn't need the secret).
  - **Master-key rotation:** a one-off server script re-encrypts all rows under `key_version + 1`.

## 8. Upload workflow architecture (PROPOSED, with verified Cloudinary facts)

Verified from Cloudinary and Vercel docs (2026-11-30):
- **Direct browser upload:** `POST https://api.cloudinary.com/v1_1/<cloud_name>/<resource_type>/upload`, with `resource_type` = `image`, `video`, `raw` or `auto`. Signed by the server, sending `api_key`, `timestamp` and `signature`. The **secret is never sent** and the signature must never be generated client-side.
- **Signature:** sort all signed params alphabetically, `k=v` joined with `&`, append the secret, then SHA-1 or **SHA-256**. Excludes `file`, `cloud_name`, `resource_type` and `api_key`. **Valid for 1 hour** from `timestamp`.
- **Vercel:** default function request body limit **4.5 MB** (413 above that). Hobby max duration 300 s. So **files must never pass through our functions**; only the small signing request does.
- **Free plan:** max image **10 MB**, max video **100 MB**, raw 10 MB, 25 MP max image. `/usage` also returns `media_limits` (`image_max_size_bytes`, `video_max_size_bytes`, …), so per-account limits can be read rather than assumed.
- **Formats:** JPG/JPEG, PNG, WebP, AVIF, GIF (incl. animated) and MP4, WebM are all supported for upload.
- **Chunked upload:** headers `X-Unique-Upload-Id` + `Content-Range: bytes s-e/total`, chunks ≥ 5 MB except the last, required for files > 100 MB. **UNVERIFIED:** whether one signature can be reused across all chunks from the browser. Needs a spike test before relying on it.
- **Folders:** `folder` is for legacy fixed-folder accounts; `asset_folder` is for dynamic-folder accounts. Which mode a given account uses is **UNVERIFIED** per account, so detect it at "Test" time and store it.

Proposed flow:
1. **Select or drop files** (multi-select) → client checks MIME type and size against the target account's `media_limits` (fallback: 10 MB image / 100 MB video).
2. **Preview** (object URL for image/video) and choose **account** (default = selected) and **folder** (default = account folder + section, e.g. `portfolio/projects`).
3. `POST /api/admin/media/sign` → `requireAdmin` → server builds the allowlisted params (`timestamp`, `folder`/`asset_folder`, optional `public_id`, `tags`) and returns them with the signature. The client can't add unsigned params.
4. Browser uploads with **XHR** (for `upload.onprogress`). **Cancel** = `xhr.abort()`; **Retry** = re-sign (fresh timestamp) and resend. Videos > 20 MB use the chunked path (after the spike in §8).
5. `POST /api/admin/media/register` with the upload response → server stores the `media_assets` row (account, `public_id`, `asset_id`, `resource_type`, format, bytes, dimensions, duration if present, `secure_url`).
6. The form field receives `secure_url` (and for gallery, `type` from `resource_type`). Saving the content record uses the **existing, unchanged** create/update routes.

Duplicate handling: client-side SHA-256 of the file is sent to `register`. If an identical hash exists on the same account, the UI offers to reuse that asset instead of uploading again.

## 9. Usage monitoring & switching (PROPOSED)

Verified: `GET https://api.cloudinary.com/v1_1/<cloud>/usage` (Basic auth key:secret), optional `date` within the last 3 months. The documented response includes `plan`, `last_updated`, `transformations|bandwidth|storage {usage, limit, used_percent}`, `objects`, `requests`, `resources`, `derived_resources` and `media_limits`. **UNVERIFIED:** a top-level `credits` object and how often figures refresh ("updated periodically"). Admin API limit: **500 requests/hour on Free**, with HTTP 420 when exceeded and `X-FeatureRateLimit-*` headers.

Free-plan context: 25 monthly credits; 1 credit = 1 GB storage **or** 1 GB bandwidth **or** 1,000 transformations. Limits are soft: alerts at about 90%, and accounts can be disabled after repeated overage.

| Account | Status | Storage | Bandwidth | Transformations | Usage status | Last checked | Selected |
|---|---|---|---|---|---|---|---|
| (from DB) | Connected / Failing / Disabled | `usage` / `limit` (`used_percent`) | same | same | Normal / Near limit / Critical / Unknown | timestamp | ● |

- **Status:** the highest `used_percent` across returned metrics (or credits, if present) against **configurable thresholds**, default **80% (near limit)** and **95% (critical)**, stored per account.
- **Refresh:** manual "Check usage" button, plus at most one cached refresh every 15 minutes on page view (well under 500/h).
- **Switching:** an explicit "Make default" action only. If an upload fails, Cloudinary's error message is shown (quota, disabled, file too large), along with a one-click choice of another active account. **Never automatic.**
- **Disable:** stops new uploads to that account. Existing media and URLs are untouched.

## 10. Proposed Admin UI structure
```
Console
├─ Media
│  ├─ Cloudinary accounts   list (table above) · add · edit · rotate secret · test · make default · disable
│  └─ Library               grid/list · filter image/video/account · search title/public_id · preview · copy URL · "use in…" (no delete yet)
├─ Content (existing pages, each URL field becomes <MediaField>)
│  <MediaField>: [ Upload ] [ Choose from library ] [ Paste URL ]   + preview + account badge
└─ AI · Questions · Reindex (unchanged)
```

## 11. Required API endpoints (PROPOSED; all `requireAdmin`, Node runtime)

| Method & path | Purpose | Returns secrets? |
|---|---|---|
| GET `/api/admin/cloudinary/accounts` | List accounts + cached usage | **No** (`has_secret`, masked key) |
| POST `/api/admin/cloudinary/accounts` | Create (validates via live test, then encrypts) | No |
| PUT `/api/admin/cloudinary/accounts/:id` | Update metadata / thresholds / folder; optional `rotate_secret` | No |
| POST `/api/admin/cloudinary/accounts/:id/test` | Credential check + folder-mode detection | No |
| POST `/api/admin/cloudinary/accounts/:id/usage` | Refresh usage (rate-aware) | No |
| POST `/api/admin/cloudinary/accounts/:id/select` | Make default (transaction: unset others) | No |
| POST `/api/admin/cloudinary/accounts/:id/disable` / `/enable` | Toggle | No |
| POST `/api/admin/media/sign` | Signed params for one upload | No (signature only) |
| POST `/api/admin/media/register` | Record a completed upload | No |
| GET `/api/admin/media` | Library listing with filters | No |

Not proposed: any delete or destroy endpoint (deferred by instruction). Existing content routes and the public API contracts stay unchanged.

## 12. Required database changes (PROPOSED; SQL in `docs/proposed-migrations/`, **not executed**)

| # | Change | Needed for | Touches existing tables? |
|---|---|---|---|
| 001 | `cloudinary_accounts` table, RLS on, no client policies | Multi-account | **No** |
| 002 | `media_assets` registry table | Traceability, library, reuse, dedupe | **No** |
| 003 *(optional)* | Create `dinesh_updates` with the columns the existing API already writes | Fix Updates/Now | No (new table) |
| 004 *(optional, needs your decision)* | `projects.media jsonb default '[]'` for screenshots and demo video | Multiple project media | **Adds one nullable column**; no existing data changed |

Not proposed: changes to existing columns, FKs from content tables to `media_assets` (URLs stay the source of truth for backward compatibility), or a profile table. Profile content is currently hard-coded, so making it editable is a separate product decision (§15, phase 7).

## 13. Security risks & mitigations

**Pre-existing findings (VERIFIED; not fixed in this phase):**

| # | Finding | Risk | Recommendation |
|---|---|---|---|
| S1 | Admin allowlist duplicated in 3 files; two guard implementations (401 vs 403) | Drift, where one list gets updated and another doesn't | Single server util + env-configured allowlist; client middleware reads `is_admin` |
| S2 | `social_highlights` create/update pass the **raw request body** to Supabase | Any column writable via admin API (mass assignment) | Allowlist fields like other routes |
| S3 | `embed_html` rendered with `v-html` on the public site | Stored XSS if an admin account is compromised | Sanitize; allow only `<iframe>` from known hosts (linkedin.com, instagram.com, …) |
| S4 | Anon key can read `ai_knowledge` (all 7 rows) | Internal notes readable by anyone with the public anon key | Confirm intent; if private, add RLS restricting anon (public site reads via service role anyway) |
| S5 | RLS policies not verifiable from outside; public routes rely on service role + `published` filter | Unknown write policies for anon/authenticated | Run §2.4 queries; ensure no anon insert/update/delete on content tables |
| S6 | Supabase error text returned verbatim | Schema details to admin UI | Map to generic messages (admin-only, low) |

**New-feature risks:**

| Risk | Mitigation |
|---|---|
| Secret exposure | AES-GCM at rest; decrypt per request; never in responses, logs or public config; `has_secret` flag only |
| Signature abuse (client adds params) | Server builds and signs an allowlisted param set; 1-hour validity inherent; short client use |
| Oversized or wrong files | Client pre-check + Cloudinary's own limits (authoritative) + `resource_type` fixed by server |
| Quota exhaustion | Thresholds, warnings, manual switch; surface Cloudinary error text |
| Admin API rate limit (500/h) | Cache usage for 15 min; no polling |
| Orphaned assets (upload ok, form unsaved) | `media_assets` registry marks unattached assets; cleanup is a later, manual feature |
| Duplicate uploads | File hash check per account |
| Credential rotation | `key_version` + re-encrypt script; per-account "rotate secret" |
| Account removal | Disable + wipe secret, keep rows (URLs keep working) |

## 14. Vercel compatibility
- File bytes never hit Vercel functions (4.5 MB body limit), only small JSON signing and register calls.
- Node runtime (not Edge) for routes that use `crypto` AES-GCM and Basic-auth fetches.
- New env var `CLOUDINARY_MASTER_KEY` must be added by you to **Production and Preview** in Vercel and to local `.env`. Existing env vars are untouched.
- No new heavy dependencies required: signing and encryption use Node `crypto`; uploads use XHR. The Cloudinary Node SDK is optional, not needed.
- Function duration (300 s Hobby) is irrelevant to uploads; usage calls are single short requests.

## 15. Implementation phases (recommended order)

| Phase | Scope | Changes data? |
|---|---|---|
| **0. Decisions** | Confirm gallery count discrepancy; review migrations 001–004; generate and add `CLOUDINARY_MASTER_KEY`; run §2.4 SQL and share the RLS output | — |
| **1. Accounts backend** | Run migration 001 (after approval) · crypto util · account CRUD/test/usage/select routes | New table only |
| **2. Accounts UI** | Media → Cloudinary accounts page (add your existing `dxvdy9bza` account first) | — |
| **3. Single-file uploader** | `/media/sign` + `<MediaUploader>` (preview, progress, cancel, retry, errors) + migration 002 + `/media/register` | New table only |
| **4. Form integration** | `<MediaField>` in Projects, Achievements, Timeline (incl. exposing existing `media` and `order_index`), Gallery. Paste-URL kept | Existing columns, same values shape |
| **5. Multi-file + video** | Multiple uploads; chunked video after a verified spike; library page (browse, search, copy, reuse) | — |
| **6. Hardening** | S1–S6 fixes (allowlist, social field allowlist, embed sanitization, RLS review) | Possibly RLS (with approval) |
| **7. Optional content model** | Migration 003 (Updates), 004 (project media), and a decision on making profile and skills editable | With approval |
| Later | Safe media deletion (unattached-only, with confirmation) | — |
