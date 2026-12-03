import { requireAdmin } from '../../utils/admin'
import { cleanNow, writeNow } from '../../utils/now'

// Admin: save (create or replace) the "What I'm doing now" entry.
export default defineEventHandler(async (event) => {
  const user = await requireAdmin(event)
  const entry = cleanNow(await readBody(event))
  const saved = await writeNow({ ...entry, updated_at: new Date().toISOString(), updated_by: user.email ?? null })
  return { now: saved }
})
