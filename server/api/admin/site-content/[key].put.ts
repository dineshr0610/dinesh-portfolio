// PUT /api/admin/site-content/:key  Body: section object. Validated, then upserted.
import { requireAdmin } from '../../../utils/admin'
import { cleanSection, SITE_CONTENT_TABLE, SITE_KEYS, type SiteKey } from '../../../utils/siteContent'
import { tableError } from '../../../utils/cloudinary/accounts'

export default defineEventHandler(async (event) => {
  const user = await requireAdmin(event)
  const key = getRouterParam(event, 'key') as SiteKey
  if (!SITE_KEYS.includes(key)) throw createError({ statusCode: 404, statusMessage: 'Unknown section.' })

  const value = cleanSection(key, await readBody(event))
  const { error } = await getServerSupabase()
    .from(SITE_CONTENT_TABLE)
    .upsert({ key, value, updated_at: new Date().toISOString(), updated_by: user.email || null }, { onConflict: 'key' })
  if (error) throw tableError(error, SITE_CONTENT_TABLE)!
  return { ok: true, value }
})
