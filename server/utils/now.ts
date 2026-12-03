/**
 * "What I'm doing now" — stored as one small JSON file in the private Supabase Storage bucket
 * `portfolio-now` (no database table). Read and written only on the server with the service key;
 * the bucket has no storage policies, so the public/anon key cannot read or write it.
 */
import { getServerSupabase } from './supabase'

export const NOW_BUCKET = 'portfolio-now'
export const NOW_FILE = 'now.json'

export interface NowMedia { type: 'image' | 'video'; src: string; poster: string | null }
export interface NowEntry {
  title: string
  description: string
  media: NowMedia | null
  published: boolean
  updated_at: string | null
  updated_by?: string | null
}

const MAX = { title: 120, description: 800, url: 600 }

function httpsUrl(v: unknown, field: string): string | null {
  const s = String(v ?? '').trim()
  if (!s) return null
  let u: URL
  try { u = new URL(s) } catch { throw createError({ statusCode: 400, statusMessage: `${field} must be a valid https:// link.` }) }
  if (u.protocol !== 'https:' || s.length > MAX.url) {
    throw createError({ statusCode: 400, statusMessage: `${field} must be an https:// link (max ${MAX.url} characters).` })
  }
  return u.toString()
}

/** Validates an Admin request body into a NowEntry (only known fields are kept). */
export function cleanNow(body: any): Omit<NowEntry, 'updated_at' | 'updated_by'> {
  const title = String(body?.title ?? '').trim()
  if (!title) throw createError({ statusCode: 400, statusMessage: 'Activity title is required.' })
  if (title.length > MAX.title) throw createError({ statusCode: 400, statusMessage: `Title is too long (max ${MAX.title} characters).` })
  const description = String(body?.description ?? '').trim()
  if (description.length > MAX.description) {
    throw createError({ statusCode: 400, statusMessage: `Description is too long (max ${MAX.description} characters).` })
  }

  let media: NowMedia | null = null
  const type = body?.media?.type
  const src = httpsUrl(body?.media?.src, 'Media link')
  if (src) {
    if (type !== 'image' && type !== 'video') throw createError({ statusCode: 400, statusMessage: 'Media type must be image or video.' })
    media = { type, src, poster: type === 'video' ? httpsUrl(body?.media?.poster, 'Video poster') : null }
  }
  return { title, description, media, published: body?.published !== false }
}

function isNotFound(err: any) {
  const status = String(err?.statusCode ?? err?.status ?? '')
  return status === '404' || /not.?found/i.test(String(err?.message ?? ''))
}

/** Returns the stored entry, or null if nothing has been saved yet. */
export async function readNow(): Promise<NowEntry | null> {
  const bucket = getServerSupabase().storage.from(NOW_BUCKET)
  const { data, error } = await bucket.download(NOW_FILE)
  if (error) {
    if (isNotFound(error)) return null
    // storage-js reports a missing file as an opaque "{}" error, so confirm by listing the bucket.
    const { data: files, error: listError } = await bucket.list('', { search: NOW_FILE, limit: 10 })
    if (!listError && !(files || []).some(f => f.name === NOW_FILE)) return null
    const why = listError?.message && listError.message !== '{}' ? listError.message : 'storage is unavailable'
    throw createError({ statusCode: 502, statusMessage: `Could not read the Now activity (${why}). Check that the private bucket "${NOW_BUCKET}" exists.` })
  }
  try {
    const parsed = JSON.parse(await data.text())
    return parsed && typeof parsed === 'object' && parsed.title ? parsed as NowEntry : null
  } catch {
    return null
  }
}

/** Replaces the stored entry (only this one file is ever written). */
export async function writeNow(entry: NowEntry): Promise<NowEntry> {
  const blob = new Blob([JSON.stringify(entry, null, 2)], { type: 'application/json' })
  const { error } = await getServerSupabase().storage.from(NOW_BUCKET)
    .upload(NOW_FILE, blob, { upsert: true, contentType: 'application/json', cacheControl: '0' })
  if (error) {
    const why = error.message && error.message !== '{}' ? error.message : 'storage error'
    throw createError({ statusCode: 502, statusMessage: `Could not save the Now activity (${why}). Check that the private bucket "${NOW_BUCKET}" exists.` })
  }
  return entry
}
