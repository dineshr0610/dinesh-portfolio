-- PROPOSED (OPTIONAL) — NOT EXECUTED. Review before applying.
-- The existing code already reads/writes `dinesh_updates` (server/api/admin/updates/*,
-- server/api/public/updates.get.ts) but the table does not exist in the live project.
-- Columns mirror exactly what the existing API inserts/selects. Apply only if you want
-- the Updates / Now feature; otherwise the admin Updates pages could be removed instead.

create table if not exists public.dinesh_updates (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  short        text,
  body         text not null,
  image        text,
  media        jsonb,
  tags         text[] default '{}',
  published    boolean not null default false,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.dinesh_updates enable row level security;
-- Public site reads via the server (service role) filtered by published = true,
-- so no anon policy is required.
revoke all on public.dinesh_updates from anon, authenticated;
