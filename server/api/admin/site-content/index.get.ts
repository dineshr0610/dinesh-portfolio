// GET /api/admin/site-content — current values (defaults filled in) + whether the table exists.
import { requireAdmin } from '../../../utils/admin'
import { getSiteContent, SITE_DEFAULTS } from '../../../utils/siteContent'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const res = await getSiteContent(getServerSupabase())
  return { ...res, defaults: SITE_DEFAULTS }
})
