// POST /api/admin/cloudinary/accounts/:id/select: make this the default upload account (manual only).
import { requireAdmin } from '../../../../../utils/admin'
import { ACCOUNTS_TABLE, getAccount, tableError } from '../../../../../utils/cloudinary/accounts'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = getRouterParam(event, 'id') as string
  const supabase = getServerSupabase()
  const row = await getAccount(supabase, id)
  if (row.status !== 'active') throw createError({ statusCode: 409, statusMessage: 'Enable this account before making it the default.' })
  if (!row.api_secret_enc) throw createError({ statusCode: 409, statusMessage: 'Add credentials to this account before making it the default.' })

  const now = new Date().toISOString()
  // Unset the current default first (a partial unique index allows at most one selected row).
  const { error: e1 } = await supabase.from(ACCOUNTS_TABLE).update({ is_selected: false, updated_at: now }).eq('is_selected', true).neq('id', id)
  const te1 = tableError(e1, ACCOUNTS_TABLE)
  if (te1) throw te1
  const { error: e2 } = await supabase.from(ACCOUNTS_TABLE).update({ is_selected: true, updated_at: now }).eq('id', id)
  const te2 = tableError(e2, ACCOUNTS_TABLE)
  if (te2) throw te2
  return { success: true }
})
