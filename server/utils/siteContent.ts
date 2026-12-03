/**
 * Editable site text (profile, about, home). Stored in `site_content` (key -> jsonb), one row per
 * section. DEFAULTS are exactly the values that were hard-coded in the Vue pages, so the public site
 * renders identically until something is edited in Admin, and keeps working if the table is missing.
 */
import { SITE_DEFAULTS } from '../../app/utils/siteDefaults'

export { SITE_DEFAULTS }
export const SITE_CONTENT_TABLE = 'site_content'

export type SiteContent = typeof SITE_DEFAULTS
export type SiteKey = keyof SiteContent
export const SITE_KEYS = Object.keys(SITE_DEFAULTS) as SiteKey[]

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const url = (v: unknown) => {
  const s = str(v, 500)
  if (!s) return ''
  if (s.startsWith('/') || /^https:\/\//i.test(s) || /^mailto:/i.test(s)) return s
  throw createError({ statusCode: 400, statusMessage: `"${s.slice(0, 60)}" must be an https:// URL or a site path starting with /.` })
}
const list = <T>(v: unknown, max: number, map: (x: any) => T | null): T[] =>
  (Array.isArray(v) ? v : []).slice(0, max).map(map).filter((x): x is T => x !== null)

/** Validates and normalises a section before it is stored. Unknown fields are dropped. */
export function cleanSection(key: SiteKey, v: any): any {
  if (key === 'profile') {
    const email = str(v?.email, 200)
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw createError({ statusCode: 400, statusMessage: 'Email is not valid.' })
    return {
      name: str(v?.name, 80), tagline: str(v?.tagline, 300), location: str(v?.location, 80), studying: str(v?.studying, 120),
      focus: str(v?.focus, 120), availability: str(v?.availability, 120), email,
      github_url: url(v?.github_url), linkedin_url: url(v?.linkedin_url), resume_url: url(v?.resume_url),
    }
  }
  if (key === 'home') {
    return {
      lede: str(v?.lede, 600) || null,
      intro: str(v?.intro, 800),
      capabilities: list(v?.capabilities, 6, c => (str(c?.title, 80) ? {
        title: str(c.title, 80), line: str(c?.line, 300),
        items: list(c?.items, 12, i => str(i, 60) || null),
      } : null)),
    }
  }
  return {
    intro: (() => { const p = list(v?.intro, 6, p => str(p, 1200) || null); return p.length ? p : null })(),
    principles: list(v?.principles, 6, p => (str(p?.title, 120) ? { title: str(p.title, 120), body: str(p?.body, 400) } : null)),
    toolkit: list(v?.toolkit, 10, t => (str(t?.area, 60) ? { area: str(t.area, 60), items: str(t?.items, 400) } : null)),
    education: list(v?.education, 10, e => (str(e?.school, 120) ? { years: str(e?.years, 40), school: str(e.school, 120), detail: str(e?.detail, 200) } : null)),
  }
}

/** DB values merged over defaults; empty strings fall back to the default. */
export async function getSiteContent(supabase: any): Promise<{ content: SiteContent; tableMissing: boolean; updatedAt: Record<string, string> }> {
  const content = structuredClone(SITE_DEFAULTS) as any
  const updatedAt: Record<string, string> = {}
  const { data, error } = await supabase.from(SITE_CONTENT_TABLE).select('key, value, updated_at')
  if (error) {
    const missing = error.code === 'PGRST205' || error.code === '42P01'
    if (!missing) console.error('[site-content] read failed:', error.code)
    return { content, tableMissing: missing, updatedAt }
  }
  for (const row of data || []) {
    if (!(row.key in content) || !row.value || typeof row.value !== 'object') continue
    for (const [k, val] of Object.entries(row.value)) {
      if (!(k in content[row.key])) continue
      const empty = val === null || val === '' || (Array.isArray(val) && val.length === 0)
      if (!empty) content[row.key][k] = val
    }
    updatedAt[row.key] = row.updated_at
  }
  return { content, tableMissing: false, updatedAt }
}
