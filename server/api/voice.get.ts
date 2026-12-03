/**
 * Chitti Voice relay: GET /api/voice?t=<sentence>&v=chitti|2point0&l=en
 * Forwards ONE sentence to the separately hosted voice service and returns audio/mpeg.
 *
 * Provider-independent: the service is whatever NUXT_VOICE_API_URL points at (Azure, Oracle, Modal, ...);
 * switching hosts is a config change. The bearer token (NUXT_VOICE_API_TOKEN) never leaves the server.
 *
 * What protects the service, honestly:
 * - The token is the only real authentication, and only this server has it.
 * - This route is public by necessity (visitors' browsers call it). Anyone, including scripts, can call it.
 *   The Sec-Fetch-Site check below only stops other websites from embedding it in browsers; it is NOT auth
 *   (non-browser clients can omit or forge it).
 * - The per-IP counter here is per serverless instance, so it is only a first, best-effort layer.
 *   The authoritative limits (per visitor, global hourly ceiling, queue size) run inside the voice
 *   service, which is a single long-running process. We pass it an opaque hash of the visitor IP.
 * - Successful audio is cached by Vercel's CDN per exact URL (text + voice + language), so a repeated
 *   sentence costs no compute. The audio contains only the requested public text, so sharing it is safe.
 */
import { createHash } from 'node:crypto'

const VOICES = new Set(['chitti', '2point0'])
const LANGS = new Set(['en'])
const PARAMS = new Set(['t', 'v', 'l'])
const MAX_CHARS = 400
const MAX_AUDIO_BYTES = 2_000_000
const WINDOW_MS = 5 * 60_000
const MAX_PER_WINDOW = 60
const hits = new Map<string, { n: number; reset: number }>()

function limited(ip: string) {
  const now = Date.now()
  const h = hits.get(ip)
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + WINDOW_MS })
    if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
    return false
  }
  h.n++
  return h.n > MAX_PER_WINDOW
}

function fail(event: any, status: number, reason: string, retryAfter?: string | null): never {
  setHeader(event, 'Cache-Control', 'no-store')
  if (retryAfter && /^\d{1,5}$/.test(retryAfter)) setHeader(event, 'Retry-After', Number(retryAfter))
  throw createError({ statusCode: status, statusMessage: reason })
}

export default defineEventHandler(async (event) => {
  const cfg = useRuntimeConfig() as any
  const url = String(cfg.VOICE_API_URL || '').trim().replace(/\/+$/, '')
  const token = String(cfg.VOICE_API_TOKEN || '')

  // Anti-hotlinking for browsers only (see header comment): not authentication.
  const site = getHeader(event, 'sec-fetch-site')
  if (site && site !== 'same-origin' && site !== 'none') fail(event, 403, 'forbidden')

  const q = getQuery(event)
  // One canonical URL per sentence: extra or repeated params would only create uncached duplicates.
  if (Object.keys(q).some(k => !PARAMS.has(k)) || Object.values(q).some(v => Array.isArray(v))) fail(event, 400, 'bad-params')
  const text = String(q.t ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  const voice = String(q.v ?? 'chitti')
  const lang = String(q.l ?? 'en')
  if (!text || text.length > MAX_CHARS || !/[A-Za-z0-9]/.test(text)) fail(event, 400, 'bad-text')
  if (!VOICES.has(voice)) fail(event, 400, 'bad-voice')
  if (!LANGS.has(lang)) fail(event, 422, 'unsupported-language')

  // On Vercel the platform sets x-forwarded-for / x-real-ip itself, so clients cannot choose their IP.
  const ip = getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (limited(ip)) fail(event, 429, 'rate-limited', '60')
  // Approved clip library first: instant, no compute, works while the voice service is asleep.
  const clip = await findClipAudio(voice, text)
  if (clip) {
    setHeader(event, 'Content-Type', 'audio/mpeg')
    setHeader(event, 'X-Content-Type-Options', 'nosniff')
    setHeader(event, 'X-Voice-Source', 'library')
    setHeader(event, 'Cache-Control', 'public, max-age=86400, s-maxage=2592000')
    return clip
  }

  if (!url || !token) fail(event, 503, 'voice-unconfigured')
  // Opaque per-visitor id for the service's rate limits (the raw IP is never sent).
  const clientId = createHash('sha256').update(`voice|${token}|${ip}`).digest('hex').slice(0, 24)
  const timeoutMs =Math.min(Math.max(Number(cfg.VOICE_TIMEOUT_MS) || 25_000, 3_000), 55_000)
  let res: Response
  try {
    res = await fetch(`${url}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Client-Id': clientId },
      body: JSON.stringify({ text, voice, lang }),
      signal: AbortSignal.timeout(timeoutMs), // a host that scaled to zero may need a while to start
      redirect: 'error',
    })
  } catch {
    fail(event, 504, 'voice-timeout')
  }

  if (!res.ok) {
    const retry = res.headers.get('retry-after')
    if (res.status === 429) fail(event, 429, 'rate-limited', retry)
    if (res.status === 503) fail(event, 503, 'voice-busy', retry)
    if (res.status === 400 || res.status === 422) fail(event, 422, 'voice-rejected')
    if (res.status === 401) console.error('[voice] service rejected the token: check NUXT_VOICE_API_TOKEN')
    fail(event, 502, 'voice-upstream')
  }
  const type = res.headers.get('content-type') || ''
  const declared = Number(res.headers.get('content-length') || 0)
  if (!type.startsWith('audio/mpeg') || declared > MAX_AUDIO_BYTES) fail(event, 502, 'voice-bad-response')
  const audio = new Uint8Array(await res.arrayBuffer())
  if (!audio.length || audio.length > MAX_AUDIO_BYTES) fail(event, 502, 'voice-bad-response')

  setHeader(event, 'Content-Type', 'audio/mpeg')
  setHeader(event, 'X-Content-Type-Options', 'nosniff')
  setHeader(event, 'X-Voice-Source', 'service')
  // 30 days at the CDN: long enough to avoid repeat generation, short enough that a retuned voice recipe
  // (or a redeploy's purge) takes over without a URL change.
  setHeader(event, 'Cache-Control', 'public, max-age=86400, s-maxage=2592000')
  return audio
})
