/** Small shared helpers for Admin pages. */

/** Readable message from a $fetch error (server statusMessage first). */
export function errMessage(e: any, fallback = 'Something went wrong.'): string {
  return e?.data?.statusMessage || e?.data?.message || e?.statusMessage || e?.message || fallback
}

/** "a, b ,, c" -> ["a","b","c"] */
export function splitList(s: string | null | undefined): string[] {
  return String(s ?? '').split(',').map(t => t.trim()).filter(Boolean)
}

/** Message shown after a content save, including the AI index result when the API returns one. */
export function savedMessage(what: string, res: any): string {
  const idx = res?.index
  if (idx && idx.ok === false) return `${what} saved. The AI assistant index could not be updated (${idx.error || 'unknown error'}); run Reindex later.`
  return `${what} saved.`
}
