<script setup lang="ts">
import { SpeakerWaveIcon, StopIcon, PauseIcon, PlayIcon, CheckIcon, ChevronRightIcon } from '@heroicons/vue/24/outline'
/**
 * Chitti: conversation UI for the portfolio's RAG assistant.
 * API contract unchanged:
 *   POST /api/ask { question }                                   → { type: 'answer', message, related } | { type: 'need_email', message }
 *   POST /api/ask { question, email, intent: 'submit_email' }    → { type: 'fallback_saved' }
 * The thread is client-side presentation only; each question is still a single request.
 */
import { ref, computed, nextTick, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { marked } from 'marked'
import RelatedItems from '~/components/ai/RelatedItems.vue'
import { useChittiVoice, VOICE_OPTIONS } from '~/composables/useChittiVoice'
import { prefersReducedMotion } from '~/plugins/motion'

const NeuralCore = defineAsyncComponent(() => import('~/components/three/NeuralCore.vue'))
const NeuralCoreStatic = defineAsyncComponent(() => import('~/components/three/NeuralCoreStatic.vue'))

useHead({ title: 'Chitti — Ask Dinesh’s AI' })

type Msg = {
  id: number
  role: 'user' | 'assistant'
  text: string
  shown?: string
  related?: any[]
  kind?: 'answer' | 'need_email' | 'saved' | 'error'
}

const { show } = useToast()
const route = useRoute()

const q = ref('')
const email = ref('')
const loading = ref(false)
const needsEmail = ref(false)
const pendingQuestion = ref('')
// Optional voice (Chitti / 2.0); the text answer never depends on it.
const tts = useChittiVoice()
const voiceEnabled = tts.enabled
const thread = ref<Msg[]>([])
const scroller = ref<HTMLElement | null>(null)
const input = ref<HTMLTextAreaElement | null>(null)
const step = ref(0)
let uid = 0
let stepTimer: ReturnType<typeof setInterval> | null = null
let revealTimer: ReturnType<typeof setInterval> | null = null

const STEPS = ['Reading your question', 'Searching projects, timeline & achievements', 'Ranking the most relevant sources', 'Writing an answer']

const prompts = [
  { title: 'What is he building now?', q: 'What is Dinesh currently building?' },
  { title: 'Tech stack', q: 'Which technologies does Dinesh use most?' },
  { title: 'VibeSync', q: 'Tell me about the VibeSync project.' },
  { title: 'Achievements', q: 'What are Dinesh’s most notable achievements?' },
  { title: 'Education', q: 'Where does Dinesh study and what?' },
  { title: 'How Chitti works', q: 'How does this AI assistant work?' },
]

const empty = computed(() => thread.value.length === 0)

// Avatar state: thinking while the request runs, answering while the reply reveals, idle otherwise.
const avatarFallback = ref(false)
const coreState = computed<'idle' | 'thinking' | 'answering'>(() => {
  if (loading.value) return 'thinking'
  const last = thread.value[thread.value.length - 1]
  if (last?.role === 'assistant' && last.shown !== undefined && last.shown !== last.text) return 'answering'
  return 'idle'
})
const stateMeta = computed(() => ({
  idle: { label: 'Online', cls: 'text-signal' },
  thinking: { label: 'Thinking', cls: 'text-ion' },
  answering: { label: 'Answering', cls: 'text-ember' },
}[coreState.value]))

// The sidebar (and its WebGL avatar) only exists at lg+. Don't allocate a GPU context on phones.
const showAvatar = ref(false)
let mqlOff: (() => void) | null = null
onMounted(() => {
  const mql = window.matchMedia('(min-width: 1024px)')
  const sync = () => { showAvatar.value = mql.matches }
  sync()
  mql.addEventListener('change', sync)
  mqlOff = () => mql.removeEventListener('change', sync)
})
onBeforeUnmount(() => mqlOff?.())

function render(text: string) {
  return text ? String(marked.parse(text)) : ''
}

function scrollToEnd() {
  nextTick(() => {
    const last = scroller.value?.lastElementChild as HTMLElement | null
    last?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'end' })
  })
}

function push(m: Omit<Msg, 'id'>) {
  const msg = { ...m, id: ++uid } as Msg
  thread.value.push(msg)
  scrollToEnd()
  return thread.value[thread.value.length - 1]!
}

/** Presentational word-by-word reveal of a completed answer. */
function reveal(msg: Msg) {
  if (prefersReducedMotion()) { msg.shown = msg.text; return }
  const words = msg.text.split(/(\s+)/)
  let i = 0
  msg.shown = ''
  if (revealTimer) clearInterval(revealTimer)
  revealTimer = setInterval(() => {
    i = Math.min(i + 3, words.length)
    msg.shown = words.slice(0, i).join('')
    if (i >= words.length) {
      clearInterval(revealTimer!)
      revealTimer = null
      msg.shown = msg.text
    }
  }, 28)
}

function startSteps() {
  step.value = 0
  stepTimer = setInterval(() => { step.value = Math.min(step.value + 1, STEPS.length - 1) }, 1100)
}
function stopSteps() {
  if (stepTimer) clearInterval(stepTimer)
  stepTimer = null
}

// ── Voice (optional; falls back to browser speech, then to text only) ─────
function speak(text: string, id: number) {
  tts.speak(id, text)
}

function stopSpeaking() {
  tts.stop()
}

const voiceLabel = computed(() => ({
  loading: tts.engine.value === 'browser' ? 'Starting…' : 'Generating voice…',
  playing: 'Speaking',
  paused: 'Paused',
  error: '',
  idle: '',
}[tts.status.value]))

// ── Ask ───────────────────────────────────────────────────────────────────
async function askQuestion(preset?: string) {
  const question = (preset ?? q.value).trim()
  if (!question || loading.value) return
  if (voiceEnabled.value) tts.unlock() // still inside the user's click/Enter: allows auto-read on mobile

  push({ role: 'user', text: question })
  q.value = ''
  autoGrow()
  needsEmail.value = false
  pendingQuestion.value = question
  loading.value = true
  startSteps()

  try {
    const res: any = await $fetch('/api/ask', { method: 'POST', body: { question } })

    if (res.type === 'need_email') {
      needsEmail.value = true
      const m = push({ role: 'assistant', text: res.message, kind: 'need_email' })
      reveal(m)
      return
    }

    if (res.type === 'answer') {
      const m = push({ role: 'assistant', text: res.message, related: res.related || [], kind: 'answer' })
      reveal(m)
      if (voiceEnabled.value) speak(res.message, m.id)
    }
  } catch {
    const msg = 'My brain is currently offline. Please try again later.'
    push({ role: 'assistant', text: msg, shown: msg, kind: 'error' })
    show('error', msg)
  } finally {
    loading.value = false
    stopSteps()
    scrollToEnd()
    nextTick(() => input.value?.focus())
  }
}

async function submitEmail() {
  if (!email.value.trim() || loading.value) return
  loading.value = true

  try {
    const res: any = await $fetch('/api/ask', {
      method: 'POST',
      body: { question: pendingQuestion.value, email: email.value, intent: 'submit_email' },
    })
    if (res.type === 'fallback_saved') {
      const text = "Thanks! I've sent your question to Dinesh. He'll get back to you soon."
      push({ role: 'assistant', text, shown: text, kind: 'saved' })
      show('success', 'Question shared with Dinesh successfully.')
      needsEmail.value = false
      email.value = ''
    }
  } catch {
    const msg = 'Failed to send email.'
    push({ role: 'assistant', text: msg, shown: msg, kind: 'error' })
    show('error', msg)
  } finally {
    loading.value = false
  }
}

function clear() {
  stopSpeaking()
  thread.value = []
  q.value = ''
  email.value = ''
  needsEmail.value = false
  pendingQuestion.value = ''
  nextTick(() => input.value?.focus())
}

function onEnter(e: KeyboardEvent) {
  if (e.shiftKey || e.isComposing) return
  e.preventDefault()
  askQuestion()
}

function autoGrow() {
  nextTick(() => {
    const el = input.value
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`
  })
}

onMounted(() => {
  const initial = typeof route.query.q === 'string' ? route.query.q.trim() : ''
  if (initial) askQuestion(initial)
  else input.value?.focus({ preventScroll: true })
})

onBeforeUnmount(() => {
  stopSteps()
  if (revealTimer) clearInterval(revealTimer)
  stopSpeaking()
})
</script>

<template>
  <div class="relative min-h-[100svh] pt-[var(--header-h)]">
    <div class="pointer-events-none absolute inset-x-0 top-0 h-[60vh] bg-[radial-gradient(50%_60%_at_50%_0%,rgba(91,95,239,0.16),transparent_70%)]" aria-hidden="true" />

    <div class="shell relative grid gap-10 lg:grid-cols-12">
      <!-- ═══ Sidebar ═══ -->
      <aside class="hidden pt-14 lg:col-span-3 lg:block">
        <div class="sticky top-[calc(var(--header-h)+2rem)] space-y-10">
          <div>
            <!-- Chitti avatar: the same neural core as the home page, its energy mirrors what Chitti is doing -->
            <div class="relative mb-5 aspect-square w-full max-w-[220px] overflow-hidden rounded-card border border-line bg-ink-1">
              <div class="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_50%,rgba(91,95,239,0.14),transparent_70%)]" aria-hidden="true" />
              <ClientOnly>
                <template v-if="showAvatar">
                  <NeuralCoreStatic v-if="avatarFallback" variant="mini" />
                  <NeuralCore v-else variant="mini" :state="coreState" @unsupported="avatarFallback = true" />
                </template>
              </ClientOnly>
            </div>
            <div>
              <p class="font-display text-lg text-bone">Chitti</p>
              <p class="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.12em]" :class="stateMeta.cls" aria-live="polite">
                <span class="h-1.5 w-1.5 rounded-full bg-current" /> {{ stateMeta.label }}
              </p>
            </div>
            <p class="mt-5 text-sm leading-relaxed text-bone-dim">
              A retrieval-augmented assistant grounded in Dinesh’s real projects, timeline and achievements.
              When it isn’t sure, it says so and forwards your question to him.
            </p>
          </div>

          <dl class="space-y-4 border-t border-line pt-6 font-mono text-[11px] uppercase tracking-[0.12em]">
            <div class="flex justify-between"><dt class="text-bone-faint">Retrieval</dt><dd class="text-bone-dim">Hybrid · pgvector</dd></div>
            <div class="flex justify-between"><dt class="text-bone-faint">Sources</dt><dd class="text-bone-dim">Portfolio CMS</dd></div>
            <div class="flex justify-between"><dt class="text-bone-faint">Fallback</dt><dd class="text-bone-dim">Human (email)</dd></div>
          </dl>

          <div class="space-y-4 border-t border-line pt-6">
            <label class="flex cursor-pointer items-center justify-between text-sm text-bone-dim">
              Read answers aloud
              <span class="relative inline-flex">
                <input v-model="voiceEnabled" type="checkbox" class="peer sr-only">
                <span class="h-6 w-11 rounded-full border border-line-strong bg-ink-2 transition-colors peer-checked:border-ion/60 peer-checked:bg-ion-deep peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-ion" />
                <span class="absolute left-1 top-1 h-4 w-4 rounded-full bg-bone transition-transform duration-250 peer-checked:translate-x-5" />
              </span>
            </label>
            <fieldset>
              <legend class="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">Voice</legend>
              <div class="grid grid-cols-2 gap-2" role="radiogroup">
                <label
                  v-for="o in VOICE_OPTIONS"
                  :key="o.id"
                  class="cursor-pointer rounded-card border px-3 py-2 text-left transition-colors"
                  :class="tts.voice.value === o.id ? 'border-ion/60 bg-ion/10 text-bone' : 'border-line text-bone-dim hover:border-line-strong'"
                >
                  <input v-model="tts.voice.value" type="radio" name="chitti-voice" :value="o.id" class="sr-only">
                  <span class="block text-sm">{{ o.label }}</span>
                  <span class="block text-[11px] text-bone-faint">{{ o.hint }}</span>
                </label>
              </div>
            </fieldset>
          </div>

          <button v-if="!empty" type="button" class="link-u text-sm text-bone-dim hover:text-bone" @click="clear">Start a new conversation</button>
        </div>
      </aside>

      <!-- ═══ Conversation ═══ -->
      <section class="flex min-h-[calc(100svh-var(--header-h))] flex-col lg:col-span-9 xl:col-span-8" aria-label="Conversation with Chitti">
        <!-- Empty state -->
        <div v-if="empty" class="flex flex-1 flex-col justify-center py-14">
          <p class="eyebrow-index mb-6">Chitti · portfolio assistant</p>
          <h1 class="display text-display-md text-balance">
            Ask me anything about <span class="serif-em text-ion">Dinesh.</span>
          </h1>
          <p class="lede mt-6">Projects, skills, education, achievements, or how this assistant itself was built.</p>

          <div class="mt-12 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <button
              v-for="(p, i) in prompts"
              :key="p.title"
              type="button"
              class="group rounded-card border border-line bg-ink-1/70 p-5 text-left transition-[border-color,background-color,transform] duration-400 ease-out-expo hover:-translate-y-0.5 hover:border-ion/40 hover:bg-ink-1"
              v-reveal="{ delay: 0.05 * i }"
              @click="askQuestion(p.q)"
            >
              <span class="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">{{ p.title }}</span>
              <span class="mt-3 block text-bone">{{ p.q }}</span>
            </button>
          </div>
        </div>

        <!-- Thread -->
        <ol v-else ref="scroller" class="flex-1 space-y-10 py-12" aria-live="polite">
          <li v-for="m in thread" :key="m.id" class="msg">
            <!-- user -->
            <div v-if="m.role === 'user'" class="flex justify-end">
              <p class="max-w-[85%] rounded-[22px] rounded-br-md bg-ink-2 px-5 py-3.5 text-bone">{{ m.text }}</p>
            </div>

            <!-- assistant -->
            <div v-else class="flex gap-4">
              <span class="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-ion-deep to-ion" aria-hidden="true">
                <span class="h-2.5 w-2.5 rounded-full bg-bone" />
              </span>
              <div class="min-w-0 flex-1">
                <div
                  class="rich text-[1.0625rem]"
                  :class="m.kind === 'error' && 'text-[#FF9B9B]'"
                  v-html="render(m.shown ?? m.text)"
                />

                <div v-if="m.kind === 'answer' && m.shown === m.text" class="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">
                  <div class="flex flex-wrap items-center gap-4">
                    <button v-if="tts.activeId.value !== m.id" type="button" class="inline-flex items-center gap-1.5 hover:text-bone" @click="speak(m.text, m.id)"><SpeakerWaveIcon class="h-3.5 w-3.5" aria-hidden="true" /> Listen</button>
                    <template v-else>
                      <button v-if="tts.status.value === 'paused'" type="button" class="inline-flex items-center gap-1.5 text-ion hover:text-bone" @click="tts.resume()"><PlayIcon class="h-3.5 w-3.5" aria-hidden="true" /> Resume</button>
                      <button v-else-if="tts.status.value === 'playing' || tts.status.value === 'loading'" type="button" class="inline-flex items-center gap-1.5 text-ion hover:text-bone" @click="tts.pause()"><PauseIcon class="h-3.5 w-3.5" aria-hidden="true" /> Pause</button>
                      <button type="button" class="inline-flex items-center gap-1.5 hover:text-bone" @click="stopSpeaking"><StopIcon class="h-3.5 w-3.5" aria-hidden="true" /> Stop</button>
                      <span v-if="voiceLabel" class="inline-flex items-center gap-1.5 normal-case tracking-normal" :class="tts.status.value === 'loading' ? 'text-bone-faint' : 'text-ion'" aria-live="polite">
                        <span class="h-1.5 w-1.5 rounded-full bg-current" :class="tts.status.value === 'loading' && 'motion-safe:animate-pulse'" />
                        {{ voiceLabel }} · {{ tts.voice.value === '2point0' ? '2.0' : 'Chitti' }}
                      </span>
                    </template>
                  </div>
                  <p v-if="tts.notice.value && (tts.activeId.value === m.id || tts.status.value === 'error')" class="mt-2 normal-case tracking-normal text-bone-faint" role="status">{{ tts.notice.value }}</p>
                </div>

                <RelatedItems v-if="m.related?.length && m.shown === m.text" :items="m.related" />
              </div>
            </div>
          </li>

          <!-- thinking -->
          <li v-if="loading" class="flex gap-4">
            <span class="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ion/40" aria-hidden="true">
              <span class="h-2.5 w-2.5 rounded-full bg-ion motion-safe:animate-ping" />
            </span>
            <ul class="space-y-2 pt-1.5 font-mono text-xs" aria-label="Chitti is thinking">
              <li v-for="(s, i) in STEPS" v-show="i <= step" :key="s" class="flex items-center gap-2" :class="i < step ? 'text-bone-faint' : 'text-bone'">
                <CheckIcon v-if="i < step" class="h-3.5 w-3.5" aria-hidden="true" /><ChevronRightIcon v-else class="h-3.5 w-3.5" aria-hidden="true" />{{ s }}<span v-if="i === step" class="dots" aria-hidden="true" />
              </li>
            </ul>
          </li>

          <!-- email fallback -->
          <li v-if="needsEmail && !loading" class="ml-12 rounded-card border border-ion/30 bg-ion/[0.06] p-5">
            <p class="text-bone">Leave your email and Dinesh will answer you personally.</p>
            <form class="mt-4 flex flex-col gap-2 sm:flex-row" @submit.prevent="submitEmail">
              <label class="sr-only" for="fallback-email">Your email</label>
              <input id="fallback-email" v-model="email" type="email" required placeholder="you@example.com" class="h-12 flex-1 rounded-full border border-line-strong bg-ink-0 px-5 text-bone placeholder:text-bone-faint focus:border-ion/60 focus:outline-none">
              <button type="submit" class="btn-primary" :disabled="loading">Notify me</button>
            </form>
          </li>
        </ol>

        <!-- Composer -->
        <div class="sticky bottom-0 z-raised -mx-[var(--gutter)] bg-gradient-to-t from-ink-0 via-ink-0 to-transparent px-[var(--gutter)] pb-5 pt-8 lg:mx-0 lg:px-0">
          <form
            class="flex items-end gap-2 rounded-[26px] border border-line-strong bg-ink-1/90 p-2 pl-5 shadow-float backdrop-blur-xl transition-colors focus-within:border-ion/50"
            @submit.prevent="askQuestion()"
          >
            <label for="chitti-input" class="sr-only">Message Chitti</label>
            <textarea
              id="chitti-input"
              ref="input"
              v-model="q"
              rows="1"
              :disabled="loading"
              placeholder="Ask about projects, skills, achievements…"
              class="max-h-[180px] min-h-[44px] flex-1 resize-none bg-transparent py-3 text-bone placeholder:text-bone-faint focus:outline-none disabled:opacity-60"
              @keydown.enter="onEnter"
              @input="autoGrow"
            />
            <button
              type="submit"
              :disabled="!q.trim() || loading"
              class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-bone text-ink-0 transition-[transform,opacity] duration-250 hover:scale-105 disabled:scale-100 disabled:opacity-30"
              aria-label="Send"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 19V5M5 12l7-7 7 7" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </button>
          </form>
          <div class="mt-3 flex items-center justify-between px-2 font-mono text-[10px] uppercase tracking-[0.12em] text-bone-faint">
            <span>Enter to send · Shift + Enter for a new line</span>
            <span class="flex items-center gap-4 lg:hidden">
              <label class="flex items-center gap-1.5"><input v-model="voiceEnabled" type="checkbox" class="accent-ion"> Voice</label>
              <label class="sr-only" for="voice-pick-m">Voice</label>
              <select id="voice-pick-m" v-model="tts.voice.value" class="rounded border border-line bg-ink-1 px-1.5 py-0.5 text-[10px] uppercase text-bone-dim">
                <option v-for="o in VOICE_OPTIONS" :key="o.id" :value="o.id">{{ o.label }}</option>
              </select>
              <button v-if="!empty" type="button" class="hover:text-bone" @click="clear">New chat</button>
            </span>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.msg { animation: msgIn 600ms var(--ease-out) both; }
@keyframes msgIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
.dots::after { content: '…'; display: inline-block; width: 1.2em; animation: dots 1.2s steps(4) infinite; overflow: hidden; vertical-align: bottom; }
@keyframes dots { from { width: 0; } to { width: 1.2em; } }
</style>
