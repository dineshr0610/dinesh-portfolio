<script setup lang="ts">
import { PlayIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { marked } from 'marked'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import { cld, pad2 } from '~/utils/media'

useHead({ title: 'Recognition — Dinesh R' })

interface Achievement {
  id: number | string
  title: string | null
  short: string | null
  long: string | null
  type: string | null
  achieved_at: string | null
  year: string | number | null
  image_url: string | null
  link_url: string | null
  tags: string[] | null
  media: { type: 'image' | 'video'; src: string; poster?: string } | null
}

const { data: achievements, pending, error } = await useFetch<Achievement[]>('/api/achievements')
const selectedAchievement = ref<Achievement | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)
let lastFocus: HTMLElement | null = null

const safeAchievements = computed(() => (Array.isArray(achievements.value) ? achievements.value.filter(Boolean) : []))

function toSafeTime(value: string | null | undefined) {
  if (!value) return Number.NEGATIVE_INFINITY
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time
}

function toYear(item: Achievement) {
  const parsed = item.achieved_at ? new Date(item.achieved_at).getFullYear() : Number.NaN
  if (!Number.isNaN(parsed)) return parsed
  const fallback = Number.parseInt(String(item.year ?? ''), 10)
  if (!Number.isNaN(fallback)) return fallback
  return new Date().getFullYear()
}

const PRESTIGE = ['award', 'competition', 'hackathon']
const featured = computed(() => {
  const ranked = [...safeAchievements.value].sort((a, b) => {
    const pa = PRESTIGE.includes(a.type || '') ? 0 : 1
    const pb = PRESTIGE.includes(b.type || '') ? 0 : 1
    return pa - pb || toSafeTime(b.achieved_at) - toSafeTime(a.achieved_at)
  })
  return ranked.slice(0, 2)
})

const grouped = computed(() => {
  const map: Record<number, Achievement[]> = {}
  for (const item of safeAchievements.value) {
    const year = toYear(item)
    ;(map[year] ||= []).push(item)
  }
  return Object.entries(map)
    .sort((a, b) => Number(b[0]) - Number(a[0]))
    .map(([year, items]) => ({ year: Number(year), items: items.sort((a, b) => toSafeTime(b.achieved_at) - toSafeTime(a.achieved_at)) }))
})

const typeCounts = computed(() => {
  const c: Record<string, number> = {}
  for (const a of safeAchievements.value) c[a.type || 'other'] = (c[a.type || 'other'] || 0) + 1
  return Object.entries(c).sort((a, b) => b[1] - a[1])
})

const errorMessage = computed(() => {
  if (!error.value) return ''
  if (typeof error.value === 'string') return error.value
  return (error.value as { message?: string }).message || 'Unknown error'
})

function formatDate(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function cover(item: Achievement, w = 900) {
  if (item.media?.type === 'image' && item.media.src) return cld(item.media.src, w)
  if (item.media?.type === 'video' && item.media.poster) return cld(item.media.poster, w)
  return cld(item.image_url, w)
}

function label(type: string | null) {
  return (type || 'milestone').replace(/[-_]/g, ' ')
}

function openAchievement(a: Achievement, ev?: Event) {
  lastFocus = (ev?.currentTarget as HTMLElement) || null
  selectedAchievement.value = a
}
function closeAchievement() {
  selectedAchievement.value = null
  nextTick(() => lastFocus?.focus())
}

function renderMarkdown(text: string | null | undefined) {
  return String(marked.parse(text || ''))
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && selectedAchievement.value) closeAchievement()
}

watch(selectedAchievement, (value) => {
  if (!import.meta.client) return
  document.documentElement.style.overflow = value ? 'hidden' : ''
  if (value) nextTick(() => closeBtn.value?.focus())
})

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  if (!import.meta.client) return
  window.removeEventListener('keydown', onKey)
  document.documentElement.style.overflow = ''
})
</script>

<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <!-- ═══ Header ═══ -->
    <header class="relative shell pb-[var(--section-y)]">
      <div class="pointer-events-none absolute -top-40 right-0 h-[480px] w-[480px] rounded-full bg-ember/[0.07] blur-3xl" aria-hidden="true" />
      <p class="eyebrow mb-8 text-ember">Recognition</p>
      <SplitWords
        tag="h1"
        intro
        class="display max-w-5xl text-display-lg text-balance"
        :segments="[{ text: 'A record of', br: true }, { text: 'showing up.', class: 'serif-em text-ember' }]"
      />
      <dl v-if="safeAchievements.length" class="mt-16 flex flex-wrap gap-x-12 gap-y-6 border-t border-line pt-8" v-reveal="{ stagger: '[data-r]' }">
        <div data-r>
          <dd class="font-display text-5xl text-bone">{{ pad2(safeAchievements.length) }}</dd>
          <dt class="eyebrow mt-2">Total</dt>
        </div>
        <div v-for="[type, n] in typeCounts" :key="type" data-r>
          <dd class="font-display text-5xl text-bone-dim">{{ pad2(n) }}</dd>
          <dt class="eyebrow mt-2 capitalize">{{ label(type) }}s</dt>
        </div>
      </dl>
    </header>

    <div v-if="pending" class="shell py-20 text-bone-faint">Loading the record…</div>
    <div v-else-if="error" class="shell py-20">
      <p class="text-bone">Achievements couldn’t be loaded.</p>
      <p class="mt-1 text-sm text-bone-faint">{{ errorMessage }}</p>
    </div>
    <div v-else-if="safeAchievements.length === 0" class="shell py-20 text-bone-dim">The record is being written.</div>

    <template v-else>
      <!-- ═══ Featured honours ═══ -->
      <section class="shell pb-[var(--section-y)]" aria-labelledby="featured-h">
        <h2 id="featured-h" class="eyebrow mb-8">Featured honours</h2>
        <div class="grid gap-6 lg:grid-cols-2">
          <button
            v-for="(a, i) in featured"
            :key="a.id"
            type="button"
            class="group relative flex min-h-[460px] flex-col justify-end overflow-hidden rounded-panel border border-ember/20 bg-ink-1 p-8 text-left transition-[border-color,box-shadow] duration-600 ease-out-expo hover:border-ember/50 hover:shadow-glow-ember md:p-10"
            v-reveal="{ delay: i * 0.1, y: 40 }"
            v-tilt
            data-cursor="Open"
            @click="openAchievement(a, $event)"
          >
            <img
              v-if="cover(a)"
              :src="cover(a, 1200)"
              alt=""
              loading="lazy"
              class="absolute inset-0 h-full w-full object-cover opacity-40 transition-[transform,opacity] duration-[1400ms] ease-out-expo group-hover:scale-[1.04] group-hover:opacity-55"
            >
            <div class="absolute inset-0 bg-gradient-to-t from-ink-0 via-ink-0/80 to-ink-0/10" />
            <div class="relative">
              <div class="mb-6 flex items-center gap-3">
                <span class="grid h-10 w-10 place-items-center rounded-full border border-ember/40 text-ember" aria-hidden="true">
                  <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="9" r="5.5" /><path d="M8.5 13.5 7 21l5-2.5L17 21l-1.5-7.5" stroke-linejoin="round" /></svg>
                </span>
                <span class="font-mono text-xs uppercase tracking-[0.14em] text-ember">{{ label(a.type) }} · {{ toYear(a) }}</span>
              </div>
              <h3 class="font-display text-[clamp(1.6rem,2.6vw,2.4rem)] leading-[1.1] text-bone text-balance">{{ a.title }}</h3>
              <p class="mt-4 line-clamp-2 max-w-lg text-bone-dim">{{ a.short }}</p>
              <span class="mt-8 inline-flex items-center gap-2 text-sm text-bone">View citation <span class="transition-transform duration-400 group-hover:translate-x-1" aria-hidden="true">→</span></span>
            </div>
          </button>
        </div>
      </section>

      <!-- ═══ Ledger ═══ -->
      <section class="shell pb-[var(--section-y)]" aria-labelledby="ledger-h">
        <h2 id="ledger-h" class="eyebrow mb-8">The full ledger</h2>
        <div v-for="section in grouped" :key="section.year" class="grid gap-6 border-t border-line pt-8 pb-14 lg:grid-cols-12">
          <div class="lg:col-span-3">
            <p class="font-display text-[clamp(3.5rem,8vw,7rem)] font-medium leading-[0.85] text-transparent [-webkit-text-stroke:1px_rgba(255,180,107,0.5)] lg:sticky lg:top-[calc(var(--header-h)+2rem)]">{{ section.year }}</p>
          </div>
          <ul class="lg:col-span-9" v-reveal="{ stagger: '[data-r]', each: 0.06 }">
            <li v-for="item in section.items" :key="item.id" data-r>
              <button
                type="button"
                class="group grid w-full grid-cols-[1fr_auto] gap-6 border-b border-line py-6 text-left md:grid-cols-[7rem_1fr_auto] md:items-center"
                @click="openAchievement(item, $event)"
              >
                <span class="relative hidden aspect-[4/3] overflow-hidden rounded-lg bg-ink-2 md:block">
                  <img v-if="cover(item)" :src="cover(item, 300)" alt="" loading="lazy" class="h-full w-full object-cover grayscale transition-[filter,transform] duration-600 group-hover:scale-105 group-hover:grayscale-0">
                  <span v-if="item.media?.type === 'video'" class="absolute bottom-1 right-1 rounded bg-ink-0/80 px-1.5 font-mono text-[10px] text-bone"><PlayIcon class="h-3 w-3" aria-hidden="true" /></span>
                </span>
                <span>
                  <span class="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">{{ label(item.type) }}<template v-if="formatDate(item.achieved_at)"> · {{ formatDate(item.achieved_at) }}</template></span>
                  <span class="mt-2 block font-display text-xl leading-snug text-bone transition-colors group-hover:text-ember md:text-2xl">{{ item.title || 'Untitled achievement' }}</span>
                  <span v-if="item.short" class="mt-2 line-clamp-2 block max-w-2xl text-sm text-bone-dim">{{ item.short }}</span>
                </span>
                <span class="self-center text-bone-faint transition-[color,transform] duration-400 group-hover:translate-x-1 group-hover:text-ember" aria-hidden="true">→</span>
              </button>
            </li>
          </ul>
        </div>
      </section>
    </template>

    <!-- ═══ Detail ═══ -->
    <Teleport to="body">
      <Transition name="sheet">
        <div
          v-if="selectedAchievement"
          class="fixed inset-0 z-modal flex items-end justify-center bg-ink-0/80 backdrop-blur-sm md:items-center md:p-6"
          role="dialog"
          aria-modal="true"
          :aria-label="selectedAchievement.title || 'Achievement'"
          @click.self="closeAchievement"
        >
          <div class="sheet-panel max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-panel border border-line-strong bg-ink-1 md:rounded-panel">
            <div class="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-ink-1/95 px-6 py-4 backdrop-blur">
              <span class="font-mono text-xs uppercase tracking-[0.14em] text-ember">{{ label(selectedAchievement.type) }} · {{ toYear(selectedAchievement) }}</span>
              <button ref="closeBtn" class="grid h-9 w-9 place-items-center rounded-full border border-line text-bone-dim hover:border-line-strong hover:text-bone" aria-label="Close" @click="closeAchievement"><XMarkIcon class="h-4 w-4" aria-hidden="true" /></button>
            </div>

            <div v-if="selectedAchievement.image_url || selectedAchievement.media?.src" class="bg-ink-0">
              <video
                v-if="selectedAchievement.media?.type === 'video'"
                controls
                autoplay
                playsinline
                :poster="selectedAchievement.media.poster"
                class="max-h-[60vh] w-full"
              >
                <source :src="selectedAchievement.media.src">
              </video>
              <img
                v-else
                :src="cld(selectedAchievement.media?.src || selectedAchievement.image_url, 1600)"
                :alt="selectedAchievement.title || ''"
                class="max-h-[60vh] w-full object-contain"
              >
            </div>

            <div class="p-6 md:p-10">
              <h2 class="font-display text-[clamp(1.6rem,3vw,2.5rem)] leading-tight text-bone">{{ selectedAchievement.title }}</h2>
              <p v-if="formatDate(selectedAchievement.achieved_at)" class="mt-3 font-mono text-xs text-bone-faint">{{ formatDate(selectedAchievement.achieved_at) }}</p>
              <div class="rich mt-8" v-html="renderMarkdown(selectedAchievement.long || selectedAchievement.short)" />
              <div v-if="selectedAchievement.tags?.length || selectedAchievement.link_url" class="mt-10 flex flex-wrap items-center gap-2 border-t border-line pt-6">
                <span v-for="tag in selectedAchievement.tags || []" :key="tag" class="chip">{{ tag }}</span>
                <a v-if="selectedAchievement.link_url" :href="selectedAchievement.link_url" target="_blank" rel="noopener" class="btn-ghost ml-auto h-10">View credential ↗</a>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.sheet-enter-active, .sheet-leave-active { transition: opacity 450ms var(--ease-out); }
.sheet-enter-active .sheet-panel, .sheet-leave-active .sheet-panel { transition: transform 600ms var(--ease-out); }
.sheet-enter-from, .sheet-leave-to { opacity: 0; }
.sheet-enter-from .sheet-panel, .sheet-leave-to .sheet-panel { transform: translateY(40px); }
</style>
