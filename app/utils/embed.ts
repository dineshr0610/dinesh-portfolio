/**
 * Social embed sanitizer (audit finding S3), shared by the server (save + public API) and the
 * Admin preview so both show exactly the same result.
 *
 * Embed markup is rendered with v-html on the public site, so only <iframe> elements whose src is
 * an https URL on an allowlisted platform host are kept. Each iframe is rebuilt from scratch with a
 * fixed set of attributes; everything else (scripts, event handlers, other tags) is dropped.
 *
 * Also accepts a plain post link instead of embed code (LinkedIn posts, YouTube videos), and always
 * shows LinkedIn posts in full: LinkedIn's "collapsed" option cuts the text to three lines.
 */
const ALLOWED_HOSTS = [
  'www.linkedin.com', 'linkedin.com',
  'www.instagram.com', 'instagram.com',
  'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com',
  'player.vimeo.com',
  'platform.twitter.com', 'twitframe.com',
  'www.facebook.com', 'facebook.com',
  'www.tiktok.com',
  'open.spotify.com',
  'codepen.io',
]

const LINKEDIN_HOSTS = /(^|\.)linkedin\.com$/i
const LINKEDIN_URN = /urn:li:(share|ugcPost|activity):(\d{6,})/i

function attr(tag: string, name: string): string | null {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null
}

function escapeAttr(v: string) {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function parseUrl(raw: string | null): URL | null {
  if (!raw) return null
  try { return new URL(raw.trim().replace(/&amp;/g, '&')) } catch { return null }
}

/** Finds the LinkedIn post id in any LinkedIn post / embed URL. */
function linkedinUrn(url: URL): string | null {
  const path = decodeURIComponent(url.pathname)
  const urn = path.match(LINKEDIN_URN)
  if (urn) return `urn:li:${urn[1]}:${urn[2]}`
  // Share links look like /posts/<name>_<slug>-activity-7154660705428770816-AbCd
  const act = path.match(/activity[-:](\d{6,})/i)
  if (act) return `urn:li:activity:${act[1]}`
  return null
}

function safeSrc(raw: string | null): string | null {
  const url = parseUrl(raw)
  if (!url || url.protocol !== 'https:') return null
  if (!ALLOWED_HOSTS.includes(url.hostname.toLowerCase())) return null
  if (LINKEDIN_HOSTS.test(url.hostname)) {
    // Always show the whole post (collapsed=1 truncates it to a few lines).
    url.searchParams.delete('collapsed')
  }
  return url.toString()
}

function dim(v: string | null): string | null {
  return v && /^\d{1,4}%?$/.test(v.trim()) ? v.trim() : null
}

function iframe(src: string, title: string, w?: string | null, h?: string | null) {
  const parts = [`src="${escapeAttr(src)}"`]
  if (w) parts.push(`width="${w}"`)
  if (h) parts.push(`height="${h}"`)
  parts.push(`title="${escapeAttr(title.slice(0, 200))}"`)
  parts.push('frameborder="0"', 'allowfullscreen', 'loading="lazy"', 'referrerpolicy="strict-origin-when-cross-origin"')
  return `<iframe ${parts.join(' ')}></iframe>`
}

/** Turns a plain post link into embed markup. Returns '' if the link is not supported. */
export function embedFromLink(raw: string): string {
  const url = parseUrl(raw)
  if (!url || url.protocol !== 'https:') return ''
  const host = url.hostname.toLowerCase()

  if (LINKEDIN_HOSTS.test(host)) {
    const urn = linkedinUrn(url)
    return urn ? iframe(`https://www.linkedin.com/embed/feed/update/${urn}`, 'LinkedIn post', '504', '900') : ''
  }
  if (host === 'youtu.be' || host.endsWith('youtube.com')) {
    const id = host === 'youtu.be'
      ? url.pathname.slice(1)
      : (url.searchParams.get('v') || url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,})/)?.[1] || '')
    return /^[\w-]{6,20}$/.test(id) ? iframe(`https://www.youtube-nocookie.com/embed/${id}`, 'YouTube video', '560', '315') : ''
  }
  return ''
}

/** Returns sanitized HTML (one or more rebuilt iframes) or '' when nothing safe remains. */
export function sanitizeEmbed(html: unknown): string {
  const input = String(html ?? '').trim()
  const out: string[] = []
  for (const m of input.matchAll(/<iframe\b[^>]*>/gi)) {
    const tag = m[0]
    const src = safeSrc(attr(tag, 'src'))
    if (!src) continue
    out.push(iframe(src, attr(tag, 'title') || 'Embedded post', dim(attr(tag, 'width')), dim(attr(tag, 'height'))))
  }
  if (!out.length && /^https:\/\/\S+$/i.test(input)) return embedFromLink(input)
  return out.join('\n')
}

/** Link to the original post on its platform (for an "Open on LinkedIn" button), or null. */
export function postLinkFromEmbed(html: unknown): string | null {
  const src = attr(String(html ?? ''), 'src')
  const url = parseUrl(src)
  if (!url) return null
  const host = url.hostname.toLowerCase()
  if (LINKEDIN_HOSTS.test(host)) {
    const urn = linkedinUrn(url)
    return urn ? `https://www.linkedin.com/feed/update/${urn}/` : null
  }
  const yt = url.pathname.match(/\/embed\/([\w-]{6,20})/)
  if (yt && host.includes('youtube')) return `https://www.youtube.com/watch?v=${yt[1]}`
  return null
}

/** Best-guess platform name for a pasted link / embed code. */
export function platformFromEmbed(html: unknown): string | null {
  const s = String(html ?? '').toLowerCase()
  if (s.includes('linkedin.com')) return 'LinkedIn'
  if (s.includes('youtube') || s.includes('youtu.be')) return 'YouTube'
  if (s.includes('instagram.com')) return 'Instagram'
  if (s.includes('twitter.com') || s.includes('twitframe.com') || s.includes('x.com/')) return 'Twitter'
  return null
}

export const EMBED_ALLOWED_HOSTS = ALLOWED_HOSTS
