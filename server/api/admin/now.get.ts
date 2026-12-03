import { requireAdmin } from '../../utils/admin'
import { readNow } from '../../utils/now'

// Admin: current "What I'm doing now" entry (published or hidden), or null.
export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  setHeader(event, 'Cache-Control', 'no-store')
  return { now: await readNow() }
})
