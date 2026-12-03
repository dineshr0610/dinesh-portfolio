-- PROPOSED — NOT EXECUTED. Needs your approval. Run in the Supabase SQL editor.
-- Editable site text (Admin → Profile & site text): profile/contact details, home page text,
-- about page (principles, toolkit/skills, education). One row per section, value is jsonb.
--
-- Impact:
--   * Creates ONE new table. No existing table, row, policy or function is changed.
--   * Until rows exist, the site shows exactly the text that is hard-coded today
--     (app/utils/siteDefaults.ts), so running this changes nothing visible by itself.
--   * Access: RLS on with no policies + grants revoked, like cloudinary_accounts. Only the
--     server (service role) reads/writes it; the public site reads it via /api/public/site-content.
-- Rollback: drop table public.site_content;

create table if not exists public.site_content (
  key        text primary key check (key in ('profile', 'home', 'about')),
  value      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);

alter table public.site_content enable row level security;
revoke all on public.site_content from anon, authenticated;
