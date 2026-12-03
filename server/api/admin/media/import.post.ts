// POST /api/admin/media/import  Body: { accountId, resourceType: 'image'|'video', prefix?, cursor? }
// Adds assets that ALREADY exist on a Cloudinary account (e.g. uploaded earlier through the
// Cloudinary console) to the media library so they can be searched and reused.
// One Admin API request per call (up to 100 assets); call again with `next_cursor` for more.
// Read-only on Cloudinary: nothing is uploaded, renamed or deleted. Existing registry rows are kept.
import { requireAdmin } from '../../../utils/admin'
import { ASSETS_TABLE, adminApi, cleanFolder, getAccount, secretOf, tableError } from '../../../utils/cloudinary/accounts'

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown, max = 500) => (typeof v === 'string' && v.length <= max ? v : null)

export default defineEventHandler(async (event) => {
  const user = await requireAdmin(event)
  const body = await readBody(event)
  const resourceType = body?.resourceType
  if (resourceType !== 'image' && resourceType !== 'video') {
    throw createError({ statusCode: 400, statusMessage: 'resourceType must be "image" or "video".' })
  }
  if (!body?.accountId) throw createError({ statusCode: 400, statusMessage: 'accountId is required.' })

  const supabase = getServerSupabase()
  const account = await getAccount(supabase, String(body.accountId))

  const params = new URLSearchParams({ max_results: '100', type: 'upload' })
  const prefix = cleanFolder(body?.prefix)
  if (prefix) params.set('prefix', prefix)
  if (typeof body?.cursor === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(body.cursor)) params.set('next_cursor', body.cursor)

  const res = await adminApi(account.cloud_name, account.api_key, secretOf(account), `resources/${resourceType}?${params}`)
  if (!res.ok) throw createError({ statusCode: res.status === 420 ? 429 : 502, statusMessage: res.error })

  const resources: any[] = Array.isArray(res.body?.resources) ? res.body.resources : []
  const rows = resources
    .filter(r => str(r.public_id, 255) && str(r.secure_url, 1000))
    .map(r => ({
      account_id: account.id,
      public_id: r.public_id,
      asset_id: str(r.asset_id, 64),
      resource_type: resourceType,
      format: str(r.format, 16),
      bytes: num(r.bytes),
      width: num(r.width),
      height: num(r.height),
      duration: num(r.duration),
      secure_url: r.secure_url,
      folder: str(r.asset_folder, 200) || str(r.folder, 200) || (r.public_id.includes('/') ? r.public_id.split('/').slice(0, -1).join('/') : null),
      original_filename: null,
      title: r.public_id.split('/').pop() || null,
      created_by: user.email || null,
      created_at: str(r.created_at, 40) || new Date().toISOString(),
    }))

  let added = 0
  if (rows.length) {
    // ignoreDuplicates: never overwrite titles or hashes of assets already in the library
    const { data, error } = await supabase
      .from(ASSETS_TABLE)
      .upsert(rows, { onConflict: 'account_id,public_id', ignoreDuplicates: true })
      .select('id')
    const te = tableError(error, ASSETS_TABLE)
    if (te) throw te
    added = data?.length ?? 0
  }

  return { scanned: resources.length, added, next_cursor: typeof res.body?.next_cursor === 'string' ? res.body.next_cursor : null }
})
