/**
 * Approved clip library for Chitti Voice (server/assets/voice-clips, built by voice-service/build_clips.py).
 * Sentences found here are served instantly from the deployment itself: no voice-service call, works while
 * the service sleeps. Only entries marked as original or licensed (with a licence note) are ever served.
 * normalizePhrase must stay identical to normalize() in build_clips.py.
 */
type ClipEntry = { voice: string; key: string; file: string; source: string; license: string }

let index: Map<string, string> | null = null

export function normalizePhrase(text: string): string {
  return text.toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
}

async function loadIndex(): Promise<Map<string, string>> {
  if (index) return index
  const map = new Map<string, string>()
  try {
    const manifest = await useStorage('assets:server').getItem<{ entries?: ClipEntry[] }>('voice-clips:manifest.json')
    for (const e of manifest?.entries || []) {
      if ((e.source === 'original' || e.source === 'licensed') && e.license?.trim() && e.key && e.file) {
        map.set(`${e.voice}|${e.key}`, e.file)
      }
    }
  } catch (err) {
    console.error('[voice] clip library unavailable:', err)
  }
  index = map
  return map
}

function toBytes(raw: unknown): Uint8Array | null {
  if (raw instanceof Uint8Array) return raw
  if (raw instanceof ArrayBuffer) return new Uint8Array(raw)
  return null
}

/**
 * Returns MP3 audio when EVERY sentence of `text` has a clip for this voice (clips are joined in order),
 * otherwise null so the caller generates speech instead.
 */
export async function findClipAudio(voice: string, text: string): Promise<Uint8Array | null> {
  const map = await loadIndex()
  if (!map.size) return null
  const sentences = text.match(/[^.!?…]+[.!?…]*/g)?.map(s => normalizePhrase(s)).filter(Boolean) || []
  if (!sentences.length || sentences.length > 6) return null
  const files: string[] = []
  for (const s of sentences) {
    const f = map.get(`${voice}|${s}`)
    if (!f) return null
    files.push(f)
  }
  const parts: Uint8Array[] = []
  for (const f of files) {
    const bytes = toBytes(await useStorage('assets:server').getItemRaw(`voice-clips:${f.replace(/\//g, ':')}`))
    if (!bytes?.length) return null
    parts.push(bytes)
  }
  if (parts.length === 1) return parts[0]!
  // MP3 frames from the same encoder concatenate cleanly (a short natural pause between sentences).
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}
