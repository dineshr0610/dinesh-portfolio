/**
 * Cloudinary delivery helper (frontend-only).
 * Inserts `f_auto,q_auto,w_<n>` after `/upload/` so the CDN serves an appropriately sized
 * AVIF/WebP. Non-Cloudinary URLs are returned untouched. Stored URLs are never modified.
 */
export function cld(url: string | null | undefined, width = 1200): string {
  if (!url) return ''
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url
  // Skip if a transformation already exists right after /upload/
  const [head, tail] = url.split('/upload/')
  if (!tail) return url
  if (/^(?:[a-z]{1,3}_[^/]+,?)+\//.test(tail)) return url
  return `${head}/upload/f_auto,q_auto,c_limit,w_${width}/${tail}`
}

/** Strip HTML tags. Used where admin-authored HTML is shown as a plain one-line summary. */
export function plain(html: string | null | undefined): string {
  if (!html) return ''
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

export function yearOf(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const d = new Date(String(value))
  if (!Number.isNaN(d.getTime())) return String(d.getFullYear())
  const m = String(value).match(/\d{4}/)
  return m ? m[0] : String(value)
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function monthYear(value: string | null | undefined): string {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
}

/** "Dec 2025 — Present" style range for projects. */
export function projectRange(p: { started_at?: string | null; ended_at?: string | null; ongoing?: boolean | null }): string {
  const start = monthYear(p.started_at)
  const end = p.ongoing ? 'Present' : monthYear(p.ended_at)
  if (!start) return end
  return end ? `${start} — ${end}` : start
}

export function projectAnchor(p: { id: string | number }): string {
  return `project-${p.id}`
}
