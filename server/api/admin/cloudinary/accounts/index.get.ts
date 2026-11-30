// GET /api/admin/cloudinary/accounts: list accounts (no secrets)
import { requireAdmin } from '../../../../utils/admin'
import { ACCOUNTS_TABLE, publicAccount, tableError, type AccountRow } from '../../../../utils/cloudinary/accounts'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const supabase = getServerSupabase()
  const { data, error } = await supabase
    .from(ACCOUNTS_TABLE)
    .select('*')
    .order('is_selected', { ascending: false })
    .order('created_at', { ascending: true })
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  return { accounts: (data as AccountRow[]).map(publicAccount) }
})
