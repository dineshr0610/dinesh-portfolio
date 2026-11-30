-- APPROVED (Phase 1-3, 2026-11-30). Run in the Supabase SQL editor; not auto-applied by this repo.
-- Stores multiple Cloudinary accounts. The API secret is stored ONLY as AES-256-GCM ciphertext
-- produced by the Nitro server using CLOUDINARY_MASTER_KEY (server-only env var, never in Supabase).
-- No client (anon/authenticated) access: RLS enabled with no policies; only the service role
-- (used exclusively by server routes guarded by requireAdmin) can read/write.

create table if not exists public.cloudinary_accounts (
  id                    uuid primary key default gen_random_uuid(),
  display_name          text not null,
  cloud_name            text not null unique,
  api_key               text not null,                 -- not secret by Cloudinary's model, but never sent to the browser unmasked
  api_secret_enc        text,                          -- 'v<key_version>:<iv_b64>:<tag_b64>:<ciphertext_b64>'; null after "remove credentials"
  key_version           smallint not null default 1,
  default_folder        text,                          -- e.g. 'portfolio'
  folder_mode           text check (folder_mode in ('fixed', 'dynamic')),  -- detected at test time
  status                text not null default 'active' check (status in ('active', 'disabled')),
  is_selected           boolean not null default false,
  warn_threshold        smallint not null default 80 check (warn_threshold between 1 and 100),
  critical_threshold    smallint not null default 95 check (critical_threshold between 1 and 100),
  last_usage            jsonb,                         -- cached subset of GET /usage (no secrets)
  last_usage_checked_at timestamptz,
  last_test_ok          boolean,
  last_test_at          timestamptz,
  last_error            text,                          -- sanitised, never contains credentials
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint thresholds_ordered check (warn_threshold < critical_threshold)
);

-- At most one selected (default) account
create unique index if not exists cloudinary_accounts_one_selected
  on public.cloudinary_accounts (is_selected) where is_selected;

alter table public.cloudinary_accounts enable row level security;
-- Intentionally NO policies: anon and authenticated roles get nothing.
revoke all on public.cloudinary_accounts from anon, authenticated;
