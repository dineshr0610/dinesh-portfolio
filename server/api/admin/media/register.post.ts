// POST /api/admin/media/register
// Body: { accountId, contentHash?, title?, result: <Cloudinary upload response> }
// Records a completed upload in media_assets. The asset is confirmed against Cloudinary's Admin API
// (GET resources/<type>/upload/<public_id>) so the registry never trusts client-supplied metadata.
// If the Admin API is rate-limited, it falls back to strict validation of the delivery URL.
import { requireAdmin } from '../../../utils/admin'
import { ASSETS_TABLE, adminApi, getAccount, secretOf, tableError } from '../../../utils/cloudinary/accounts'

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const str = (v: unknown, max = 500) => (typeof v === 'string' && v.length <= max ? v : null)

export default defineEventHandler(async (event) => {
  const user = await requireAdmin(event)
  const body = await readBody(event)
  const r = body?.result || {}
  const publicId = str(r.public_id, 255)
  const resourceType = r.resource_type === 'image' || r.resource_type === 'video' ? r.resource_type : null
  if (!body?.accountId || !publicId || !resourceType) {
    throw createError({ statusCode: 400, statusMessage: 'accountId, result.public_id and result.resource_type are required.' })
  }

  const supabase = getServerSupabase()
  const account = await getAccount(supabase, String(body.accountId))
  const path = `resources/${resourceType}/upload/${publicId.split('/').map(encodeURIComponent).join('/')}`
  const verify = await adminApi(account.cloud_name, account.api_key, secretOf(account), path)

  let src: Record<string, unknown>
  let verified = true
  if (verify.ok) {
    src = verify.body
  } else if (verify.status === 420 || verify.status === 0) {
    // Rate-limited / unreachable: accept only a URL that provably belongs to this cloud + public_id
    const url = str(r.secure_url, 1000) || ''
    if (!url.startsWith(`https://res.cloudinary.com/${account.cloud_name}/`) || !url.includes(publicId)) {
      throw createError({ statusCode: 400, statusMessage: 'Upload result does not match this Cloudinary account.' })
    }
    src = r
    verified = false
  } else {
    throw createError({ statusCode: 400, statusMessage: verify.status === 404 ? 'Asset not found on this Cloudinary account.' : verify.error })
  }

  const row = {
    account_id: account.id,
    public_id: publicId,
    asset_id: str(src.asset_id, 64),
    resource_type: resourceType,
    format: str(src.format, 16),
    bytes: num(src.bytes),
    width: num(src.width),
    height: num(src.height),
    duration: num(src.duration),
    secure_url: str(src.secure_url, 1000) || str(r.secure_url, 1000),
    folder: str(src.asset_folder, 200) || str(src.folder, 200),
    original_filename: str(r.original_filename, 200),
    content_hash: typeof body.contentHash === 'string' && /^[a-f0-9]{64}$/.test(body.contentHash) ? body.contentHash : null,
    title: str(body.title, 200),
    created_by: user.email || null,
  }
  if (!row.secure_url) throw createError({ statusCode: 400, statusMessage: 'Upload result is missing secure_url.' })

  const { data, error } = await supabase
    .from(ASSETS_TABLE)
    .upsert(row, { onConflict: 'account_id,public_id', ignoreDuplicates: false })
    .select('id, public_id, secure_url, resource_type, format, bytes, width, height, duration, created_at')
    .single()
  const te = tableError(error, ASSETS_TABLE)
  if (te) throw te
  return { asset: data, verified }
})
