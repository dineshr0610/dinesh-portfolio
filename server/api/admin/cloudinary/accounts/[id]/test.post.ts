// POST /api/admin/cloudinary/accounts/:id/test: re-verify stored credentials (also refreshes usage + folder mode)
import { requireAdmin } from '../../../../../utils/admin'
import { ACCOUNTS_TABLE, getAccount, publicAccount, secretOf, tableError, type AccountRow } from '../../../../../utils/cloudinary/accounts'
import { checkCredentials } from '../../../../../utils/cloudinary/check'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = getRouterParam(event, 'id') as string
  const supabase = getServerSupabase()
  const row = await getAccount(supabase, id)
  const check = await checkCredentials(row.cloud_name, row.api_key, secretOf(row))
  const now = new Date().toISOString()

  const updates: Record<string, unknown> = { last_test_at: now, last_test_ok: check.ok, updated_at: now }
  if (check.ok) {
    updates.folder_mode = check.folder_mode
    updates.last_error = check.usage_error
    if (check.usage) { updates.last_usage = check.usage; updates.last_usage_checked_at = now }
  } else {
    updates.last_error = check.error
  }

  const { data, error } = await supabase.from(ACCOUNTS_TABLE).update(updates).eq('id', id).select('*').single()
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  return { ok: check.ok, error: check.ok ? null : check.error, account: publicAccount(data as AccountRow) }
})
