// Field allowlist for social_highlights writes (audit finding S2: no raw request bodies).
import { sanitizeEmbed, EMBED_ALLOWED_HOSTS } from './embed'

export function socialHighlightPayload(body: any, partial = false) {
  const out: Record<string, unknown> = {}
  if (!partial || body?.platform !== undefined) {
    const platform = String(body?.platform ?? '').trim()
    if (!platform) throw createError({ statusCode: 400, statusMessage: 'Platform is required.' })
    out.platform = platform.slice(0, 40)
  }
  if (!partial || body?.title !== undefined) out.title = String(body?.title ?? '').trim().slice(0, 200) || null
  if (!partial || body?.embed_html !== undefined) {
    const html = sanitizeEmbed(body?.embed_html)
    if (!html) {
      throw createError({
        statusCode: 400,
        statusMessage: `Embed code must contain an <iframe> from a supported site (${EMBED_ALLOWED_HOSTS.filter(h => !h.startsWith('www.')).join(', ')}).`,
      })
    }
    out.embed_html = html
  }
  if (!partial || body?.published !== undefined) out.published = body?.published !== false
  return out
}
