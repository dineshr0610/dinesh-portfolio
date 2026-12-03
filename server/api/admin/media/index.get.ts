// GET /api/admin/media?type=image|video&account=<id>&q=<text>&folder=<prefix>&page=1&limit=40
// Media library listing from the media_assets registry. Never returns secrets.
import { requireAdmin } from '../../../utils/admin'
import { ACCOUNTS_TABLE, ASSETS_TABLE, tableError } from '../../../utils/cloudinary/accounts'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const q = getQuery(event)
  const supabase = getServerSupabase()

  const limit = Math.min(Math.max(Number(q.limit) || 40, 1), 100)
  const page = Math.max(Number(q.page) || 1, 1)
  const from = (page - 1) * limit

  let query = supabase
    .from(ASSETS_TABLE)
    .select('id, account_id, public_id, asset_id, resource_type, format, bytes, width, height, duration, secure_url, folder, original_filename, title, created_by, created_at', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, from + limit - 1)

  if (q.type === 'image' || q.type === 'video') query = query.eq('resource_type', q.type)
  if (typeof q.account === 'string' && /^[0-9a-f-]{36}$/i.test(q.account)) query = query.eq('account_id', q.account)
  if (typeof q.folder === 'string' && q.folder.trim()) {
    const f = q.folder.trim().replace(/[%_,()]/g, '')
    query = query.ilike('folder', `${f}%`)
  }
  if (typeof q.q === 'string' && q.q.trim()) {
    // Strip characters that have meaning in PostgREST filter syntax
    const s = q.q.trim().slice(0, 80).replace(/[%_,()*]/g, ' ')
    query = query.or(`title.ilike.%${s}%,public_id.ilike.%${s}%,original_filename.ilike.%${s}%`)
  }

  const { data, error, count } = await query
  const te = tableError(error, ASSETS_TABLE)
  if (te) throw te

  const { data: accounts, error: accErr } = await supabase.from(ACCOUNTS_TABLE).select('id, display_name, cloud_name')
  const ae = tableError(accErr, ACCOUNTS_TABLE)
  if (ae) throw ae
  const byId = Object.fromEntries((accounts || []).map(a => [a.id, a]))

  return {
    items: (data || []).map(a => ({
      ...a,
      account_name: byId[a.account_id]?.display_name ?? 'Unknown account',
      cloud_name: byId[a.account_id]?.cloud_name ?? null,
    })),
    total: count ?? 0,
    page,
    limit,
  }
})
