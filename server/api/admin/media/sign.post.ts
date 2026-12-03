// POST /api/admin/media/sign
// Body: { accountId?, resourceType: 'image'|'video', folder?, contentHash?, force? }
// Returns everything the browser needs to upload DIRECTLY to Cloudinary (file bytes never pass
// through Vercel, which caps request bodies at 4.5 MB). The API secret never leaves the server:
// only api_key, timestamp and a SHA-256 signature of the allowlisted params are returned.
import { requireAdmin } from '../../../utils/admin'
import { ACCOUNTS_TABLE, ASSETS_TABLE, cleanFolder, secretOf, tableError, type AccountRow } from '../../../utils/cloudinary/accounts'
import { signParams } from '../../../utils/cloudinary/crypto'

// Free-plan limits from Cloudinary's plan comparison (10 MB image / 100 MB video), used only when the
// account's own /usage media_limits are unknown. Cloudinary still enforces the real limit server-side.
const FALLBACK_LIMITS = { image: 10 * 1000 * 1000, video: 100 * 1000 * 1000 }

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody(event)
  const resourceType = body?.resourceType
  if (resourceType !== 'image' && resourceType !== 'video') {
    throw createError({ statusCode: 400, statusMessage: 'resourceType must be "image" or "video".' })
  }

  const supabase = getServerSupabase()
  let q = supabase.from(ACCOUNTS_TABLE).select('*').limit(1)
  q = body?.accountId ? q.eq('id', String(body.accountId)) : q.eq('is_selected', true)
  const { data: rows, error } = await q
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  const account = (rows?.[0] ?? null) as AccountRow | null
  if (!account) {
    throw createError({ statusCode: 409, statusMessage: body?.accountId ? 'Cloudinary account not found.' : 'No default Cloudinary account. Add one under Media → Cloudinary accounts.' })
  }
  if (account.status !== 'active') throw createError({ statusCode: 409, statusMessage: `"${account.display_name}" is disabled. Choose another account.` })

  // Duplicate detection (same file already uploaded to this account)
  const contentHash = typeof body?.contentHash === 'string' && /^[a-f0-9]{64}$/.test(body.contentHash) ? body.contentHash : null
  if (contentHash && !body?.force) {
    const { data: dup, error: dupErr } = await supabase
      .from(ASSETS_TABLE)
      .select('id, public_id, secure_url, resource_type, format, bytes, width, height, created_at')
      .eq('account_id', account.id).eq('content_hash', contentHash).limit(1)
    const dte = tableError(dupErr, ASSETS_TABLE)
    if (dte) throw dte
    if (dup?.length) return { duplicate: dup[0], accountId: account.id }
  }

  const folder = cleanFolder(body?.folder) || account.default_folder || ''
  const timestamp = Math.floor(Date.now() / 1000)
  const params: Record<string, string | number> = { timestamp }
  if (folder) params[account.folder_mode === 'dynamic' ? 'asset_folder' : 'folder'] = folder

  // Optional custom public ID (file name part only). Never overwrites an existing asset.
  const publicId = String(body?.publicId ?? '').trim()
  if (publicId) {
    if (publicId.length > 120 || !/^[A-Za-z0-9_\-.]+$/.test(publicId) || publicId.startsWith('.')) {
      throw createError({ statusCode: 400, statusMessage: 'Public ID may contain letters, numbers, "_", "-" and "." only (max 120).' })
    }
    params.public_id = publicId
    params.overwrite = 'false'
  } else {
    // Readable IDs: original file name + random suffix (no collisions, no overwrites)
    params.use_filename = 'true'
    params.unique_filename = 'true'
  }

  // Optional tags (e.g. the Admin section) to help find assets later in Cloudinary
  const tags = (Array.isArray(body?.tags) ? body.tags : [])
    .map((t: unknown) => String(t).trim().toLowerCase())
    .filter((t: string) => /^[a-z0-9_-]{1,40}$/.test(t))
    .slice(0, 5)
  if (tags.length) params.tags = tags.join(',')

  const signature = signParams(params, secretOf(account), 'sha256')
  const limits = account.last_usage?.media_limits
  const maxBytes = resourceType === 'image'
    ? (limits?.image_max_size_bytes || FALLBACK_LIMITS.image)
    : (limits?.video_max_size_bytes || FALLBACK_LIMITS.video)

  return {
    accountId: account.id,
    accountName: account.display_name,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(account.cloud_name)}/${resourceType}/upload`,
    fields: { ...params, api_key: account.api_key, signature },
    maxBytes,
    expiresAt: new Date((timestamp + 3600) * 1000).toISOString(), // signatures are valid for 1 hour
  }
})
