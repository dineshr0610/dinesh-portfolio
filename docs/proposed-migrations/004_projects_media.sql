-- PROPOSED (OPTIONAL, needs your decision) — NOT EXECUTED.
-- `projects` currently supports a single `image`. This adds ONE nullable jsonb column for
-- screenshots and a demo video. Existing rows and the existing `image` column are untouched;
-- `image` stays the primary thumbnail used by the site.
-- Shape: [{ "type": "image"|"video", "src": "<url>", "poster": "<url>|null", "caption": "<text>|null" }]
-- Requires follow-up code changes (admin form + /projects page + API field allowlist) after approval.

alter table public.projects
  add column if not exists media jsonb not null default '[]'::jsonb;
