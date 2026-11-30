// POST /api/admin/cloudinary/accounts/:id/status  { status: 'active' | 'disabled', remove_credentials?: boolean }
// Disabling stops NEW uploads only; existing media and URLs are untouched (delivery doesn't need the secret).
// remove_credentials wipes the encrypted secret (row kept so media records stay attributable).
import { requireAdmin } from '../../../../../utils/admin'
import { ACCOUNTS_TABLE, getAccount, publicAccount, tableError, type AccountRow } from '../../../../../utils/cloudinary/accounts'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = getRouterParam(event, 'id') as string
  const body = await readBody(event)
  const status = body?.status
  if (status !== 'active' && status !== 'disabled') throw createError({ statusCode: 400, statusMessage: 'status must be "active" or "disabled".' })

  const supabase = getServerSupabase()
  const row = await getAccount(supabase, id)
  if (status === 'active' && !row.api_secret_enc && !body?.remove_credentials) {
    throw createError({ statusCode: 409, statusMessage: 'Add credentials again (edit → rotate secret) before enabling.' })
  }

  const updates: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
  if (status === 'disabled') updates.is_selected = false
  if (body?.remove_credentials === true) Object.assign(updates, { api_secret_enc: null, status: 'disabled', is_selected: false })

  const { data, error } = await supabase.from(ACCOUNTS_TABLE).update(updates).eq('id', id).select('*').single()
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  return { account: publicAccount(data as AccountRow) }
})
