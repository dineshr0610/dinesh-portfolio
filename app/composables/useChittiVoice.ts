/**
 * Chitti Voice: speaks assistant answers with the hosted "Chitti" / "2.0" voices.
 * - Answer markdown → plain sentences → /api/voice per sentence (next one prefetched while the current plays).
 * - Pause / resume / stop; one answer plays at a time.
 * - If the voice service is unavailable, falls back to the browser's speech engine; the text answer is never affected.
 * - Mobile: audio is "unlocked" during the user's tap (unlock()), because iOS/Android block playback that starts
 *   after a network wait. The browser fallback speaks sentence by sentence (Chrome cuts long utterances, and
 *   Android has no real speechSynthesis.pause), so pause = cancel and resume = replay the current sentence.
 * Preferences (enabled, voice) are remembered in localStorage.
 */
import { ref, computed, onMounted, getCurrentInstance } from 'vue'
import { marked } from 'marked'

export type VoiceId = 'chitti' | '2point0'
export type VoiceStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error'

export const VOICE_OPTIONS: { id: VoiceId; label: string; hint: string }[] = [
  { id: 'chitti', label: 'Chitti', hint: 'Bright, crisp robot' },
  { id: '2point0', label: '2.0', hint: 'Deeper, heavier robot' },
]

const KEY_ENABLED = 'chitti.voice.enabled'
const KEY_VOICE = 'chitti.voice.id'
const CLOUD_RETRY_MS = 60_000
const MAX_CHUNK = 280
const MAX_CHUNKS = 30 // a very long answer is read up to here; the full text stays on screen

// Shared across the app (single player).
const enabled = ref(false)
const voice = ref<VoiceId>('chitti')
const activeId = ref<number | null>(null)
const status = ref<VoiceStatus>('idle')
const engine = ref<'cloud' | 'browser' | null>(null)
const notice = ref('')
let loaded = false
let cloudDownUntil = 0
let session = 0
let audio: HTMLAudioElement | null = null
let aborter: AbortController | null = null
let finishPlay: ((ok: boolean) => void) | null = null
const urls = new Set<string>()

// Browser-engine queue
let bQueue: string[] = []
let bIndex = 0
let bVoice: SpeechSynthesisVoice | null = null
let bLang = 'en-US'
let bSeq = 0

function loadPrefs() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    enabled.value = localStorage.getItem(KEY_ENABLED) === '1'
    const v = localStorage.getItem(KEY_VOICE)
    if (v === 'chitti' || v === '2point0') voice.value = v
  } catch { /* storage blocked: keep defaults */ }
}

function savePrefs() {
  try {
    localStorage.setItem(KEY_ENABLED, enabled.value ? '1' : '0')
    localStorage.setItem(KEY_VOICE, voice.value)
  } catch { /* ignore */ }
}

/** Markdown answer → speakable plain text (no symbols, URLs or code). */
export function toSpeech(markdown: string): string {
  const html = String(marked.parse(markdown || ''))
  let text: string
  if (typeof document !== 'undefined') {
    const el = document.createElement('div')
    el.innerHTML = html.replace(/<pre[\s\S]*?<\/pre>/gi, ' ')
    el.querySelectorAll('li').forEach(li => li.append('. '))
    el.querySelectorAll('p,h1,h2,h3,h4,br').forEach(n => n.append(' '))
    text = el.textContent || ''
  } else {
    text = html.replace(/<[^>]+>/g, ' ')
  }
  return text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[*_`#>|~]+/g, ' ')
    .replace(/\s*\.\s*\./g, '.')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Sentence chunks; the first is kept short so speech starts quickly. */
export function chunkText(text: string): string[] {
  const sentences = text.match(/[^.!?…]+[.!?…]+["')\]]*|[^.!?…]+$/g)?.map(s => s.trim()).filter(Boolean) || []
  const out: string[] = []
  for (const s of sentences) {
    const pieces = s.length <= MAX_CHUNK ? [s] : s.split(/(?<=[,;:])\s+/)
    for (let p of pieces) {
      while (p.length > MAX_CHUNK) {
        const cut = p.lastIndexOf(' ', MAX_CHUNK)
        out.push(p.slice(0, cut > 40 ? cut : MAX_CHUNK))
        p = p.slice(cut > 40 ? cut + 1 : MAX_CHUNK)
      }
      const last = out[out.length - 1]
      // Keep chunks sentence-sized (each is generated while the previous plays); only glue tiny
      // fragments together, and never into the first chunk (fast start).
      if (out.length > 1 && last && p.length < 40 && last.length + p.length + 1 <= 120) out[out.length - 1] = `${last} ${p}`
      else out.push(p)
    }
  }
  // Pieces without letters/digits ("—", "...") are not speakable and the service rejects them.
  return out.filter(c => /[\p{L}\p{N}]/u.test(c)).slice(0, MAX_CHUNKS)
}

// Read through a function: pause() can change the status while speak() awaits.
const isPaused = () => status.value === 'paused'
const hasSynth = () => typeof window !== 'undefined' && !!window.speechSynthesis

let silentUrl = ''
/** 50 ms of silence as a WAV blob URL (built locally, no asset needed). */
function silence(): string {
  if (silentUrl) return silentUrl
  const n = 1200, buf = new ArrayBuffer(44 + n * 2), d = new DataView(buf)
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) d.setUint8(o + i, s.charCodeAt(i)) }
  w(0, 'RIFF'); d.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ')
  d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true)
  d.setUint32(24, 24000, true); d.setUint32(28, 48000, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true)
  w(36, 'data'); d.setUint32(40, n * 2, true)
  silentUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }))
  return silentUrl
}

/** Call synchronously inside a click/tap handler so later (post-network) playback is allowed on mobile. */
function unlock() {
  if (typeof window === 'undefined') return
  try {
    audio = audio || new Audio()
    if (!audio.src || audio.paused) {
      audio.src = silence()
      audio.play().catch(() => {})
    }
  } catch { /* ignore */ }
  try {
    if (hasSynth() && !window.speechSynthesis.speaking) {
      const u = new SpeechSynthesisUtterance(' ')
      u.volume = 0
      window.speechSynthesis.speak(u)
    }
  } catch { /* ignore */ }
}

function revoke(url: string) {
  if (urls.delete(url)) URL.revokeObjectURL(url)
}

function cleanup() {
  aborter?.abort()
  aborter = null
  if (audio) { audio.onended = null; audio.onerror = null; audio.pause() }
  finishPlay?.(false) // release a speak() loop waiting on playback
  finishPlay = null
  for (const u of [...urls]) revoke(u)
  bSeq++
  bQueue = []
  if (hasSynth()) window.speechSynthesis.cancel()
}

function stop() {
  session++
  cleanup()
  activeId.value = null
  status.value = 'idle'
  engine.value = null
}

async function fetchChunk(text: string, v: VoiceId, signal: AbortSignal): Promise<string> {
  const res = await fetch(`/api/voice?${new URLSearchParams({ t: text, v, l: 'en' })}`, { signal })
  if (!res.ok) {
    const err: any = new Error(`voice ${res.status}`)
    err.status = res.status
    throw err
  }
  const blob = await res.blob()
  if (!blob.size) throw Object.assign(new Error('empty audio'), { status: 502 })
  const url = URL.createObjectURL(blob)
  urls.add(url)
  return url
}

function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  const synth = window.speechSynthesis
  const now = synth.getVoices()
  if (now.length) return Promise.resolve(now)
  return new Promise(resolve => {
    const done = () => resolve(synth.getVoices())
    synth.addEventListener('voiceschanged', done, { once: true })
    setTimeout(done, 1500)
  })
}

function browserNext(my: number) {
  if (my !== session || isPaused()) return
  if (bIndex >= bQueue.length) { stop(); return }
  const seq = ++bSeq
  const u = new SpeechSynthesisUtterance(bQueue[bIndex])
  u.lang = bLang
  if (bVoice) u.voice = bVoice
  u.rate = 1
  u.pitch = voice.value === '2point0' ? 0.6 : 0.9
  const current = () => my === session && seq === bSeq && !isPaused()
  u.onstart = () => { if (current()) status.value = 'playing' }
  u.onend = () => { if (current()) { bIndex++; browserNext(my) } }
  u.onerror = (e) => {
    if (!current() || e.error === 'interrupted' || e.error === 'canceled') return
    if (e.error === 'not-allowed') {
      status.value = 'error'
      notice.value = 'Your browser blocked speech. Press Listen to try again.'
      return
    }
    bIndex++
    browserNext(my)
  }
  window.speechSynthesis.speak(u)
}

async function speakWithBrowser(chunks: string[], my: number) {
  if (!hasSynth()) {
    status.value = 'error'
    notice.value = 'Voice isn’t available in this browser. The text answer is above.'
    return
  }
  engine.value = 'browser'
  const tamil = chunks.some(c => /[஀-௿]/.test(c))
  const voices = await waitForVoices()
  if (my !== session) return
  const want = tamil ? 'ta' : 'en'
  bVoice = voices.find(v => v.lang.toLowerCase().startsWith(want) && /google|natural|online/i.test(v.name))
    || voices.find(v => v.lang.toLowerCase().startsWith(want)) || null
  bLang = tamil ? 'ta-IN' : 'en-US'
  bQueue = chunks
  bIndex = 0
  browserNext(my)
}

async function speak(id: number, markdown: string) {
  stop()
  unlock() // still inside the click: lets the later play() succeed on mobile
  const my = session
  activeId.value = id
  status.value = 'loading'
  notice.value = ''
  const chunks = chunkText(toSpeech(markdown))
  if (!chunks.length) { stop(); return }

  const tamil = chunks.some(c => /[஀-௿]/.test(c))
  if (tamil || Date.now() < cloudDownUntil) {
    if (!tamil) notice.value = 'Using your browser’s voice (Chitti’s voice is unavailable right now).'
    return speakWithBrowser(chunks, my)
  }

  aborter = new AbortController()
  const signal = aborter.signal
  const v = voice.value
  engine.value = 'cloud'
  audio = audio || new Audio()
  audio.preload = 'auto'

  const pending: Promise<string>[] = []
  const get = (i: number) => (pending[i] ??= fetchChunk(chunks[i]!, v, signal))

  for (let i = 0; i < chunks.length; i++) {
    let url: string
    try {
      url = await get(i)
    } catch (e: any) {
      if (my !== session || e?.name === 'AbortError') return
      // Service down / asleep / busy / limited: continue with the browser voice for the rest.
      cloudDownUntil = Date.now() + CLOUD_RETRY_MS
      notice.value = e?.status === 429
        ? 'Voice limit reached for now. Using your browser’s voice.'
        : 'Chitti’s voice is unavailable right now. Using your browser’s voice.'
      return speakWithBrowser(chunks.slice(i), my) // if paused meanwhile, it waits for resume()
    }
    if (my !== session) return
    for (const n of [i + 1, i + 2]) if (n < chunks.length) get(n).catch(() => {}) // prefetch while this one plays
    while (isPaused()) {                                   // paused between sentences: wait for resume
      await new Promise(r => setTimeout(r, 150))
      if (my !== session) return
    }

    const ok = await new Promise<boolean>((resolve) => {
      finishPlay = resolve
      audio!.onended = () => resolve(true)
      audio!.onerror = () => resolve(false)
      audio!.src = url
      audio!.play().then(() => { if (my === session && !isPaused()) status.value = 'playing' })
        .catch((err) => { if (err?.name !== 'AbortError') resolve(false) })
    })
    finishPlay = null
    if (my !== session) return
    revoke(url)
    if (!ok) {
      notice.value = 'Playback was blocked or failed. Press Listen to try again.'
      status.value = 'error'
      return
    }
  }
  if (my === session) stop()
}

function pause() {
  if (status.value !== 'playing' && status.value !== 'loading') return
  status.value = 'paused'
  if (engine.value === 'cloud') audio?.pause()
  else if (hasSynth()) { bSeq++; window.speechSynthesis.cancel() } // replayed from this sentence on resume
}

function resume() {
  if (status.value !== 'paused') return
  status.value = 'playing'
  if (engine.value === 'cloud') {
    // Mid-sentence: continue the element. Between sentences (or still loading): speak() picks it up.
    if (audio && finishPlay && !audio.ended) audio.play().catch(() => {})
  } else {
    browserNext(session)
  }
}

function setEnabled(v: boolean) {
  loadPrefs()
  enabled.value = v
  if (!v) stop()
  savePrefs()
}

function setVoice(v: VoiceId) {
  loadPrefs()
  voice.value = v
  savePrefs()
}

export function useChittiVoice() {
  // Read saved preferences after mount so server and client render the same initial HTML.
  if (getCurrentInstance()) onMounted(loadPrefs)
  return {
    enabled: computed({ get: () => enabled.value, set: setEnabled }),
    voice: computed({ get: () => voice.value, set: setVoice }),
    activeId, status, engine, notice,
    speak, pause, resume, stop, unlock,
  }
}
