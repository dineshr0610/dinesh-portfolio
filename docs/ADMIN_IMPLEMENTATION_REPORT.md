# Admin & media management — implementation report

_2026-12-03 · Phases 4–10. Builds on the Phase 1–3 Cloudinary work (`docs/ADMIN_SUPABASE_CLOUDINARY_AUDIT.md`)._

## 0. Why "upload didn't work"

The upload pipeline itself was healthy. Verified against your live account `dxvdy9bza` with requests that cannot store
anything (deliberately invalid file bytes):

| Check | Result |
|---|---|
| Stored API secret decrypts with `NUXT_CLOUDINARY_MASTER_KEY` | OK |
| Server-generated SHA-256 upload signature accepted by Cloudinary | OK (`400 Invalid image file`, i.e. past auth) |
| One signature reused across chunked-upload parts | OK (part 1 → `done:false`, last part → only rejected for content) |
| `media_assets` rows before this work | **0**, so no upload had ever completed |

What was missing was the UI path: the Cloudinary accounts page had no upload action, and content forms only had URL boxes.
The only uploader was a separate page you had to find, followed by copying URLs by hand. That is what phases 4–5 fix.

## 1. Admin functionality

| Area | What you can do now |
|---|---|
| **Navigation** | Sidebar grouped Content / Media / AI; new *Profile & site text*, *Updates / Now*, *Media library*; Sign out; dashboard cards for Profile and Media |
| **Projects** | Create/edit with validation, **Upload / Choose from library / paste URL** for the cover image, live preview, save confirmation, readable errors |
| **Achievements** | Same, for the certificate/cover image **and** attached photo/video + video poster (`media` jsonb). Unknown existing `type` values and extra `media` keys are preserved |
| **Timeline** | Rebuilt form (it had no labels or validation before). Image upload + **the existing `media` column is now editable** (image or video + poster) |
| **Gallery** | Type follows the uploaded file; video poster auto-derived from the first frame (one click); search + filter in the list; **Add many**: upload a batch → review titles → create all (draft or published) |
| **Updates / Now** | Shared form with image + video upload; clear "run migration 003" message until the table exists |
| **Profile & site text** | Contact details, availability, location/studying/focus, GitHub/LinkedIn/résumé links, footer tagline, home intro + capabilities, about intro paragraphs, principles, toolkit (skills), education. Add/remove/reorder rows. Needs migration 005 to save |
| **Media library** | Grid with search (title, file name, public ID), filter by type / account / folder, pagination, preview (image/video), metadata (account, cloud, size, dimensions, duration, folder, asset ID), copy URL, edit title, **Import from Cloudinary** (adds existing console uploads to the library, read-only on Cloudinary) |
| **Cloudinary accounts** | Unchanged behaviour + "Upload media" shortcut and guidance |
| **Social highlights** | Unchanged UI; saves are now field-allowlisted and embed-sanitized (see §7) |

## 2. Media upload workflows

1. **From any media field in a form**: *Upload* opens an inline uploader (single file, starts immediately) → URL fills the field.
2. **Choose from library**: modal picker with search/filters → fills the field (for Gallery, also sets image/video type).
3. **Paste a URL**: still works exactly as before; existing records are untouched.
4. **Media library → Upload files**: multi-file (up to 50 queued, 2 in parallel), drag & drop, per-file progress, cancel, retry, optional custom public IDs.
5. **Gallery → Add many**: batch upload that creates gallery items.
6. **Import from Cloudinary**: registers assets already on an account so they appear in the library.

Engine details (`app/composables/useCloudinaryUpload.ts`):
- Browser → Cloudinary directly (files never pass through Vercel's 4.5 MB limit). Secret never leaves the server.
- Files **> 20 MB use chunked upload** (6 MB parts, `X-Unique-Upload-Id` + `Content-Range`), each part retried.
- Automatic retry with backoff (3 attempts) for network/5xx errors; friendly messages for quota, size, signature, rate-limit errors.
- Size checked against the selected account's real limits (Free: 10 MB image / 100 MB video).
- Duplicate detection (SHA-256 per account) → *Use existing* or *Upload anyway*.
- Readable public IDs (`use_filename` + `unique_filename`), never overwrites; optional custom public ID; Admin-section tags.
- Every asset is recorded with its **account**, `public_id`, `asset_id`, type, format, bytes, dimensions, duration, folder, uploader.
- Accounts are **never switched automatically**; the default account is preselected, others are a manual choice.
- **Nothing deletes or renames media** on Cloudinary. Deleting a content row leaves the file in Cloudinary and the library.

Formats: JPG, PNG, WebP, AVIF, GIF, SVG, MP4, WebM, MOV.

## 3. Data you can manage in Admin

| Table | Fields editable in Admin |
|---|---|
| projects | title, short, long (HTML), tech[], image, demo, repo, started_at, ended_at, ongoing, published |
| achievements | title, type, achieved_at, short, long (Markdown), link_url, image_url, media {type, src, poster}, tags[], published |
| timeline | title, subtitle, date, description (HTML), image, **media {type, src, poster}**, tags[], published |
| gallery | type, src, poster, title, description, published_at, tags[], published |
| dinesh_updates *(after 003)* | title, short, body, image, media {video, poster}, tags[], published, published_at |
| social_highlights | platform, title, embed_html (sanitized), published |
| ai_knowledge | section, title, content, priority, published (unchanged pages) |
| ai_unanswered_questions | answer / reopen / delete (unchanged pages) |
| site_content *(after 005)* | profile, home, about (see §1) |
| media_assets | title (other metadata comes from Cloudinary) |
| cloudinary_accounts | as in Phase 1–3 |

Not exposed (by design): `timeline.order_index` and `gallery.order_index` (the public pages sort by date, so the field would have no visible effect); `documents` (derived RAG data).

## 4. Content still hard-coded

| Content | Where | Why / how to change |
|---|---|---|
| Portrait photos | `public/portraits/*`, `composables/usePortrait.ts` | Optimised multi-size local files; changing them needs a redeploy (could move to Cloudinary later) |
| Résumé PDF file | `public/Dinesh_Resume.pdf` | The **link** is now editable (point it at any hosted PDF); the uploader handles images/videos, not PDFs |
| Page headlines & section labels | e.g. "Interfaces that think.", "I build for the web, with care." | Design copy tied to animations (SplitWords segments); left in code |
| Home "Fig. 01 — Chitti", Ask page copy, example prompts | `pages/index.vue`, `pages/ask.vue` | Product copy |
| About intro *default* paragraphs | `pages/about.vue` | Editable once you tick "Replace the introduction paragraphs" (the default keeps its Chitti link) |
| Footer tech line, OG/SEO meta | `Footer.vue`, `nuxt.config.ts` | Site-level config |
| `public/resume.md` (AI knowledge source) | RAG indexer | AI behaviour deliberately not modified |

## 5. SQL migrations

All in `docs/proposed-migrations/`. **None of these were executed.**

| File | What it does | Impact |
|---|---|---|
| `003_dinesh_updates.sql` | Creates `dinesh_updates` with exactly the columns the existing API reads/writes | New table only; enables Updates / Now admin + public page |
| `005_site_content.sql` | Creates `site_content (key, value jsonb)` | New table only; site looks identical until you save something |
| `006_ai_knowledge_private.sql` | Removes anon/authenticated access to `ai_knowledge` | Stops public REST reads of your AI notes (verified readable today: 7 rows). No feature uses anon reads, so nothing breaks |
| `004_projects_media.sql` *(optional)* | `projects.media` jsonb for extra screenshots/video | Needs a follow-up code change before it is useful |

## 6. Manual setup still required

1. Approve and run **003**, **005**, **006** in the Supabase SQL editor (order doesn't matter).
2. Deploy this code (commit → push → Vercel). Nothing new is needed in Vercel. Optional: `NUXT_ADMIN_EMAILS` (comma-separated) to change admins without a code change.
3. Optional: *Media library → Import from Cloudinary* (images, then videos) so your ~1.3 GB of existing assets become reusable from the picker.
4. Git refuses to run in this folder ("dubious ownership": folder owned by Administrators). Fix once with
   `git config --global --add safe.directory E:/dinesh-portfolio`.

## 7. Security & reliability (Phase 6) and test results

| Item | Change | Verified |
|---|---|---|
| S1 duplicated admin allowlists | One list in `server/utils/admin.ts` (env-overridable); `_guard.ts` re-exports it; client middleware asks `/api/admin/me` instead of keeping its own list; 401 (signed out) vs 403 (not admin) made consistent | All admin routes → 401 without a session (tested 9 routes incl. new ones) |
| S2 social highlights mass assignment | Explicit field allowlist on create/update; service-role client like other admin routes | Code review |
| S3 embed XSS | Server rebuilds embeds as `<iframe>` only, https only, allowlisted hosts, fixed attributes; applied on save **and** when serving the public API (covers old rows) | 9 attack cases blocked (script, onload, `javascript:`, lookalike host, http, attribute break-out, srcdoc, img onerror, unknown host); both existing LinkedIn embeds preserved |
| S4 ai_knowledge public read | Migration 006 prepared (needs approval) | Anon read confirmed (7 rows) |
| Missing-table handling | Updates / site text show actionable messages; public site falls back | `/updates` page renders its empty state |
| Pages without the admin route guard | Added to Achievements list/forms, Gallery list/forms | — |

Build & regression:
- `nuxt build` succeeds; `nuxi typecheck`: **0 new errors** (24 pre-existing errors in untouched files).
- Public pages `/`, `/about`, `/contact`, `/projects`, `/achievements`, `/timeline`, `/gallery`, `/updates` return 200 with identical text; no console errors.
- Contact form / email code, RAG/AI code, auth architecture (Supabase email+password), and existing data: **unchanged**.
- Performance: uploads bypass Vercel; library thumbnails use Cloudinary transformations (`w_400`, `f_auto`); public site text is one cached request (`s-maxage=60`).

**Not yet verified in the browser (requires your sign-in):** the Admin screens themselves, a real upload, and the mobile layout of the new screens. See the conversation for the next step.

## 8. Ready to populate?

**Yes for projects, achievements, timeline, gallery and media**, once this is deployed and a real upload is confirmed.
**Updates / Now and Profile & site text** become editable as soon as migrations 003 and 005 are run.
