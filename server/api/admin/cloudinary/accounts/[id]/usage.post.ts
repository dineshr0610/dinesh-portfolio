// POST /api/admin/cloudinary/accounts/:id/usage: refresh usage from GET /usage.
// Rate-aware: returns the cached value if checked within the last 60 s (Admin API: 500 req/h on Free).
import { requireAdmin } from '../../../../../utils/admin'
import { ACCOUNTS_TABLE, adminApi, getAccount, publicAccount, secretOf, summariseUsage, tableError, type AccountRow } from '../../../../../utils/cloudinary/accounts'

const MIN_INTERVAL_MS = 60_000

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = getRouterParam(event, 'id') as string
  const supabase = getServerSupabase()
  const row = await getAccount(supabase, id)

  const last = row.last_usage_checked_at ? Date.parse(row.last_usage_checked_at) : 0
  if (Date.now() - last < MIN_INTERVAL_MS) return { cached: true, account: publicAccount(row) }

  const res = await adminApi(row.cloud_name, row.api_key, secretOf(row), 'usage')
  const now = new Date().toISOString()
  const updates: Record<string, unknown> = res.ok
    ? { last_usage: summariseUsage(res.body), last_usage_checked_at: now, last_error: null, updated_at: now }
    : { last_error: res.error, updated_at: now }

  const { data, error } = await supabase.from(ACCOUNTS_TABLE).update(updates).eq('id', id).select('*').single()
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  if (!res.ok) throw createError({ statusCode: 502, statusMessage: res.error })
  return { cached: false, account: publicAccount(data as AccountRow) }
})
