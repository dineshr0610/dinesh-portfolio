/**
 * Server-side Cloudinary account helpers.
 * Secrets are decrypted only inside these functions, per request, and never returned or logged.
 */
import { decryptSecret, CloudinaryConfigError } from './crypto'

export const ACCOUNTS_TABLE = 'cloudinary_accounts'
export const ASSETS_TABLE = 'media_assets'
const API = 'https://api.cloudinary.com/v1_1'

export type AccountRow = {
  id: string
  display_name: string
  cloud_name: string
  api_key: string
  api_secret_enc: string | null
  key_version: number
  default_folder: string | null
  folder_mode: 'fixed' | 'dynamic' | null
  status: 'active' | 'disabled'
  is_selected: boolean
  warn_threshold: number
  critical_threshold: number
  last_usage: UsageSummary | null
  last_usage_checked_at: string | null
  last_test_ok: boolean | null
  last_test_at: string | null
  last_error: string | null
  created_at: string
  updated_at: string
}

export type Metric = { usage: number | null; limit: number | null; used_percent: number | null }
export type UsageSummary = {
  plan: string | null
  last_updated: string | null
  storage: Metric | null
  bandwidth: Metric | null
  transformations: Metric | null
  credits: Metric | null
  media_limits: { image_max_size_bytes?: number; video_max_size_bytes?: number; raw_max_size_bytes?: number; image_max_px?: number } | null
}

/** Shape sent to the browser. Never contains the secret; the API key is masked. */
export function publicAccount(row: AccountRow) {
  const usage = row.last_usage
  const peak = usage ? Math.max(...[usage.storage, usage.bandwidth, usage.transformations, usage.credits].map(m => m?.used_percent ?? 0)) : null
  let usage_status: 'normal' | 'near_limit' | 'critical' | 'unknown' = 'unknown'
  if (peak !== null && usage) usage_status = peak >= row.critical_threshold ? 'critical' : peak >= row.warn_threshold ? 'near_limit' : 'normal'
  return {
    id: row.id,
    display_name: row.display_name,
    cloud_name: row.cloud_name,
    api_key_masked: row.api_key ? `••••${row.api_key.slice(-4)}` : '',
    has_secret: !!row.api_secret_enc,
    default_folder: row.default_folder,
    folder_mode: row.folder_mode,
    status: row.status,
    is_selected: row.is_selected,
    warn_threshold: row.warn_threshold,
    critical_threshold: row.critical_threshold,
    usage,
    usage_peak_percent: peak,
    usage_status,
    last_usage_checked_at: row.last_usage_checked_at,
    last_test_ok: row.last_test_ok,
    last_test_at: row.last_test_at,
    last_error: row.last_error,
    created_at: row.created_at,
  }
}

/** Map Supabase "table missing" errors to a clear, actionable message. */
export function tableError(error: { code?: string; message?: string } | null, table: string) {
  if (!error) return null
  if (error.code === 'PGRST205' || error.code === '42P01' || /could not find the table/i.test(error.message || '')) {
    return createError({
      statusCode: 503,
      statusMessage: `Database table "${table}" is missing. Run the approved migration in supabase/migrations/ via the Supabase SQL editor.`,
    })
  }
  return createError({ statusCode: 500, statusMessage: 'Database request failed.' })
}

export async function getAccount(supabase: any, id: string): Promise<AccountRow> {
  const { data, error } = await supabase.from(ACCOUNTS_TABLE).select('*').eq('id', id).maybeSingle()
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  if (!data) throw createError({ statusCode: 404, statusMessage: 'Cloudinary account not found.' })
  return data as AccountRow
}

export function secretOf(row: AccountRow): string {
  if (!row.api_secret_enc) throw createError({ statusCode: 409, statusMessage: 'This account has no stored credentials. Add the API secret again.' })
  try {
    return decryptSecret(row.api_secret_enc)
  } catch (e) {
    if (e instanceof CloudinaryConfigError) throw createError({ statusCode: 500, statusMessage: e.message })
    throw createError({ statusCode: 500, statusMessage: 'Stored credential could not be decrypted (master key changed?).' })
  }
}

/** Sanitised error text: never echoes credentials. */
export function cloudinaryErrorMessage(status: number, body: any): string {
  const msg = typeof body?.error?.message === 'string' ? body.error.message : ''
  if (status === 401) return 'Cloudinary rejected the credentials (invalid API key or secret).'
  if (status === 420) return 'Cloudinary Admin API rate limit reached. Try again later.'
  if (status === 404) return msg || 'Not found on Cloudinary.'
  return (msg || `Cloudinary request failed (HTTP ${status}).`).replace(/[A-Za-z0-9_-]{20,}/g, '…')
}

/** Admin API call with Basic auth (api_key:api_secret). */
export async function adminApi(cloudName: string, apiKey: string, secret: string, path: string) {
  const auth = Buffer.from(`${apiKey}:${secret}`).toString('base64')
  let res: Response
  try {
    res = await fetch(`${API}/${encodeURIComponent(cloudName)}/${path}`, { headers: { Authorization: `Basic ${auth}` } })
  } catch {
    return { ok: false as const, status: 0, error: 'Could not reach Cloudinary.' }
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) return { ok: false as const, status: res.status, error: cloudinaryErrorMessage(res.status, body) }
  return { ok: true as const, status: res.status, body }
}

function metric(m: any): Metric | null {
  if (!m || typeof m !== 'object') return null
  const n = (v: any) => (typeof v === 'number' ? v : null)
  return { usage: n(m.usage), limit: n(m.limit), used_percent: n(m.used_percent) }
}

/** Keep only documented, non-sensitive fields from GET /usage. */
export function summariseUsage(body: any): UsageSummary {
  return {
    plan: typeof body?.plan === 'string' ? body.plan : null,
    last_updated: typeof body?.last_updated === 'string' ? body.last_updated : null,
    storage: metric(body?.storage),
    bandwidth: metric(body?.bandwidth),
    transformations: metric(body?.transformations),
    credits: metric(body?.credits), // not in the documented sample; kept if present
    media_limits: body?.media_limits && typeof body.media_limits === 'object'
      ? {
          image_max_size_bytes: body.media_limits.image_max_size_bytes,
          video_max_size_bytes: body.media_limits.video_max_size_bytes,
          raw_max_size_bytes: body.media_limits.raw_max_size_bytes,
          image_max_px: body.media_limits.image_max_px,
        }
      : null,
  }
}

/** Folder: letters, digits, _ - / ; no traversal; max 120 chars. */
export function cleanFolder(input: unknown): string {
  const f = String(input ?? '').trim().replace(/^\/+|\/+$/g, '')
  if (!f) return ''
  if (f.length > 120 || !/^[A-Za-z0-9_\-/]+$/.test(f) || f.split('/').some(p => !p || p === '.' || p === '..')) {
    throw createError({ statusCode: 400, statusMessage: 'Folder may contain letters, numbers, "_", "-" and "/" only.' })
  }
  return f
}

export function cleanText(input: unknown, max: number, field: string, required = false): string {
  const s = String(input ?? '').trim()
  if (required && !s) throw createError({ statusCode: 400, statusMessage: `${field} is required.` })
  if (s.length > max) throw createError({ statusCode: 400, statusMessage: `${field} is too long.` })
  return s
}
