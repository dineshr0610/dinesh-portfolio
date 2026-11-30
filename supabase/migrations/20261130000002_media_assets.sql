-- APPROVED (Phase 1-3, 2026-11-30). Run in the Supabase SQL editor; not auto-applied by this repo.
-- Registry of assets uploaded through Admin. Content tables keep storing plain URLs
-- (backward compatible); this table adds traceability (account, public_id, asset_id),
-- library browsing, reuse and duplicate detection. No FK from content tables.

create table if not exists public.media_assets (
  id                uuid primary key default gen_random_uuid(),
  account_id        uuid not null references public.cloudinary_accounts(id) on delete restrict,
  public_id         text not null,
  asset_id          text,
  resource_type     text not null check (resource_type in ('image', 'video', 'raw')),
  format            text,
  bytes             bigint,
  width             integer,
  height            integer,
  duration          double precision,       -- videos, when returned by Cloudinary
  secure_url        text not null,
  folder            text,
  original_filename text,
  content_hash      text,                   -- sha-256 of the file, computed client-side, for duplicate detection
  title             text,
  created_by        text,                   -- admin email from the verified session
  created_at        timestamptz not null default now(),
  unique (account_id, public_id)
);

create index if not exists media_assets_account_idx on public.media_assets (account_id);
create index if not exists media_assets_type_created_idx on public.media_assets (resource_type, created_at desc);
create index if not exists media_assets_hash_idx on public.media_assets (account_id, content_hash) where content_hash is not null;

alter table public.media_assets enable row level security;
revoke all on public.media_assets from anon, authenticated;
