/**
 * Shared upload engine for Admin (used by MediaUploader / MediaField).
 *  1. optional SHA-256 of the file (duplicate detection)
 *  2. server signs an allowlisted parameter set (/api/admin/media/sign)
 *  3. browser uploads DIRECTLY to Cloudinary (file bytes never touch Vercel)
 *     - files > CHUNK_THRESHOLD use Cloudinary chunked upload (6 MB parts, X-Unique-Upload-Id +
 *       Content-Range). One signature covers every part (verified 2026-12-03).
 *     - each request is retried automatically on network/5xx errors
 *  4. server confirms the asset with Cloudinary and records it (/api/admin/media/register)
 * The API secret never reaches the browser.
 */
export type UploadKind = 'image' | 'video'
export type UploadPhase = 'hashing' | 'signing' | 'uploading' | 'registering'

export const MEDIA_TYPES: Record<string, UploadKind> = {
  'image/jpeg': 'image', 'image/png': 'image', 'image/webp': 'image', 'image/avif': 'image', 'image/gif': 'image', 'image/svg+xml': 'image',
  'video/mp4': 'video', 'video/webm': 'video', 'video/quicktime': 'video',
}

const CHUNK_THRESHOLD = 20 * 1024 * 1024
const CHUNK_SIZE = 6 * 1024 * 1024 // Cloudinary minimum is 5 MB for every part except the last
const MAX_ATTEMPTS = 3

export function kindOf(file: File): UploadKind | null {
  return MEDIA_TYPES[file.type] ?? null
}

export function formatBytes(n: number | null | undefined) {
  if (n === null || n === undefined) return '—'
  const u = ['B', 'KB', 'MB', 'GB']
  let i = 0; let v = n
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++ }
  return `${v.toFixed(v < 10 && i ? 1 : 0)} ${u[i]}`
}

/** "My Photo (1).JPG" -> "my-photo-1" (valid Cloudinary public ID part) */
export function slugifyName(name: string) {
  return name.replace(/\.[^.]+$/, '').normalize('NFKD').replace(/[^\w\s-]/g, '').trim()
    .replace(/[\s_]+/g, '-').replace(/-+/g, '-').toLowerCase().slice(0, 80)
}

export async function sha256(file: File): Promise<string | null> {
  if (file.size > 200_000_000 || typeof crypto === 'undefined' || !crypto.subtle) return null
  try {
    const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
  } catch { return null }
}

class UploadError extends Error {
  retryable: boolean
  canceled: boolean
  constructor(msg: string, opts: { retryable?: boolean; canceled?: boolean } = {}) {
    super(msg)
    this.retryable = !!opts.retryable
    this.canceled = !!opts.canceled
  }
}

function friendlyCloudinaryError(status: number, message: string) {
  if (/file size too large/i.test(message)) return `${message} — compress the file or choose an account with a higher limit.`
  if (status === 401 || /invalid signature|api_key/i.test(message)) return 'Cloudinary rejected the upload signature. Re-test the account under Media → Cloudinary accounts.'
  if (status === 420 || /rate limit/i.test(message)) return 'Cloudinary rate limit reached. Wait a few minutes and retry.'
  if (/quota|limit exceeded|disabled/i.test(message)) return `${message} — this account may be over quota; choose another account.`
  return message || `Cloudinary rejected the upload (HTTP ${status}).`
}

function postForm(url: string, fd: FormData, headers: Record<string, string>, onProgress: (loaded: number) => void, signal?: AbortSignal): Promise<any> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v)
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded) }
    xhr.onload = () => {
      let body: any = {}
      try { body = JSON.parse(xhr.responseText) } catch { /* non-JSON */ }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body)
      const msg = body?.error?.message || ''
      reject(new UploadError(friendlyCloudinaryError(xhr.status, msg), { retryable: xhr.status >= 500 || xhr.status === 0 }))
    }
    xhr.onerror = () => reject(new UploadError('Network error while uploading to Cloudinary.', { retryable: true }))
    xhr.ontimeout = () => reject(new UploadError('Upload timed out.', { retryable: true }))
    xhr.onabort = () => reject(new UploadError('Upload canceled.', { canceled: true }))
    if (signal) {
      if (signal.aborted) { xhr.abort(); return }
      signal.addEventListener('abort', () => xhr.abort(), { once: true })
    }
    xhr.send(fd)
  })
}

async function withRetry<T>(fn: () => Promise<T>, onRetry?: (attempt: number) => void): Promise<T> {
  let last: any
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try { return await fn() } catch (e: any) {
      last = e
      if (!e?.retryable || attempt === MAX_ATTEMPTS) throw e
      onRetry?.(attempt)
      await new Promise(r => setTimeout(r, 1000 * 2 ** (attempt - 1)))
    }
  }
  throw last
}

export type UploadOptions = {
  accountId: string
  folder?: string
  publicId?: string
  tags?: string[]
  title?: string
  force?: boolean
  hash?: string | null
  signal?: AbortSignal
  onPhase?: (p: UploadPhase) => void
  onProgress?: (percent: number) => void
  onNote?: (note: string) => void
}

export type UploadResult =
  | { kind: 'done'; asset: any }
  | { kind: 'duplicate'; asset: any; hash: string | null }

export async function uploadToCloudinary(file: File, opts: UploadOptions): Promise<UploadResult> {
  const kind = kindOf(file)
  if (!kind) throw new UploadError(`Unsupported file type (${file.type || 'unknown'}).`)

  let hash = opts.hash ?? null
  if (hash === null && !opts.force) { opts.onPhase?.('hashing'); hash = await sha256(file) }

  opts.onPhase?.('signing')
  const sig: any = await $fetch('/api/admin/media/sign', {
    method: 'POST',
    body: { accountId: opts.accountId, resourceType: kind, folder: opts.folder, publicId: opts.publicId, tags: opts.tags, contentHash: hash, force: opts.force },
  }).catch((e: any) => { throw new UploadError(e?.data?.statusMessage || e?.message || 'Could not prepare the upload.') })
  if (sig.duplicate) return { kind: 'duplicate', asset: sig.duplicate, hash }
  if (file.size > sig.maxBytes) {
    throw new UploadError(`File is ${formatBytes(file.size)}; "${sig.accountName}" accepts ${kind}s up to ${formatBytes(sig.maxBytes)}. Compress it or choose another account.`)
  }

  opts.onPhase?.('uploading')
  const fields = sig.fields as Record<string, string | number>
  const makeForm = (blob: Blob) => {
    const fd = new FormData()
    for (const [k, v] of Object.entries(fields)) fd.append(k, String(v))
    fd.append('file', blob, file.name)
    return fd
  }
  const report = (loaded: number) => opts.onProgress?.(Math.min(99, Math.round((loaded / file.size) * 100)))
  const retryNote = (n: number) => opts.onNote?.(`Connection problem — retrying (${n}/${MAX_ATTEMPTS - 1})…`)

  let result: any
  if (file.size <= CHUNK_THRESHOLD) {
    result = await withRetry(() => postForm(sig.uploadUrl, makeForm(file), {}, report, opts.signal), retryNote)
  } else {
    const uploadId = (crypto as any).randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`
    for (let start = 0; start < file.size; start += CHUNK_SIZE) {
      const end = Math.min(start + CHUNK_SIZE, file.size)
      const headers = { 'X-Unique-Upload-Id': uploadId, 'Content-Range': `bytes ${start}-${end - 1}/${file.size}` }
      result = await withRetry(
        () => postForm(sig.uploadUrl, makeForm(file.slice(start, end)), headers, loaded => report(start + loaded), opts.signal),
        retryNote,
      )
    }
    if (!result?.public_id) throw new UploadError('Cloudinary did not confirm the final part of the upload.')
  }
  opts.onNote?.('')

  opts.onPhase?.('registering')
  const reg: any = await withRetry(() => $fetch('/api/admin/media/register', {
    method: 'POST',
    body: { accountId: sig.accountId, contentHash: hash, title: opts.title ?? file.name.replace(/\.[^.]+$/, ''), result },
  }).catch((e: any) => {
    const status = e?.response?.status ?? e?.statusCode ?? 0
    throw new UploadError(
      `Uploaded to Cloudinary, but saving to the media library failed: ${e?.data?.statusMessage || e?.message || 'unknown error'}. URL: ${result?.secure_url || ''}`,
      { retryable: status === 0 || status >= 500 },
    )
  }))
  opts.onProgress?.(100)
  return { kind: 'done', asset: reg.asset }
}

/** Accounts that can accept uploads right now, plus the default one. */
export async function loadUploadAccounts() {
  const res: any = await $fetch('/api/admin/cloudinary/accounts')
  const usable = (res.accounts as any[]).filter(a => a.status === 'active' && a.has_secret)
  const def = usable.find(a => a.is_selected) || usable[0] || null
  return { all: res.accounts as any[], usable, def }
}
