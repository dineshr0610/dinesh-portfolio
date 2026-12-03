// PATCH /api/admin/media/:id  Body: { title }
// Edits registry metadata only. Never renames or deletes anything on Cloudinary (URLs stay valid).
import { requireAdmin } from '../../../utils/admin'
import { ASSETS_TABLE, cleanText, tableError } from '../../../utils/cloudinary/accounts'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = getRouterParam(event, 'id')
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) throw createError({ statusCode: 400, statusMessage: 'Invalid asset id.' })
  const body = await readBody(event)
  const title = cleanText(body?.title, 200, 'Title')

  const { data, error } = await getServerSupabase()
    .from(ASSETS_TABLE)
    .update({ title: title || null })
    .eq('id', id)
    .select('id, title')
    .maybeSingle()
  const te = tableError(error, ASSETS_TABLE)
  if (te) throw te
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Asset not found.' })
  return { asset: data }
})
