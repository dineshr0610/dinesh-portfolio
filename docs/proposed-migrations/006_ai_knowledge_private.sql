-- PROPOSED — NOT EXECUTED. Needs your approval. Run in the Supabase SQL editor.
-- Audit finding S4: `ai_knowledge` (7 rows) is readable by anyone holding the public anon key
-- (verified 2026-12-03: anon REST read returned 7 rows).
--
-- Who reads ai_knowledge today (verified in code):
--   * Admin API routes  -> service role (bypasses RLS)  -> unaffected
--   * RAG indexer/retrieval (Chitti) -> service role     -> unaffected
--   * The public site never reads it with the anon key.
-- So removing anon/authenticated access does not change any feature; it only stops direct
-- reads of the raw knowledge notes through the public REST API.
--
-- Step 1 (inspect, read-only): see which policies exist now.
select policyname, roles, cmd, qual from pg_policies where schemaname = 'public' and tablename = 'ai_knowledge';

-- Step 2 (apply): enable RLS, drop every existing policy on the table, revoke client grants.
alter table public.ai_knowledge enable row level security;

do $$
declare p record;
begin
  for p in select policyname from pg_policies where schemaname = 'public' and tablename = 'ai_knowledge' loop
    execute format('drop policy %I on public.ai_knowledge', p.policyname);
  end loop;
end $$;

revoke all on public.ai_knowledge from anon, authenticated;

-- Verify: with the anon key, GET /rest/v1/ai_knowledge should now return [] (or 401/permission denied).
-- Rollback (restores public read):
--   grant select on public.ai_knowledge to anon, authenticated;
--   create policy "public read" on public.ai_knowledge for select to anon, authenticated using (true);
