<script setup lang="ts">
import { PlayIcon } from '@heroicons/vue/24/outline'
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import ScrubText from '~/components/ui/ScrubText.vue'
import SocialCarousel from '~/components/SocialCarousel.vue'
import { cld, plain, projectRange, projectAnchor, yearOf, pad2 } from '~/utils/media'
import { prefersReducedMotion, MOTION } from '~/plugins/motion'

const NeuralCore = defineAsyncComponent(() => import('~/components/three/NeuralCore.vue'))
const NeuralCoreStatic = defineAsyncComponent(() => import('~/components/three/NeuralCoreStatic.vue'))

useHead({ title: 'Dinesh R — Frontend & Applied AI Engineer' })

// Data: same endpoints as before
const { data: projects } = await useFetch<any[]>('/api/projects')
const { data: galleryData } = await useFetch<any[]>('/api/public/gallery')
const { data: timeline } = await useFetch<any[]>('/api/public/timeline')
const { data: achievements } = await useFetch<any[]>('/api/achievements')
// "What I'm doing now" (Admin dashboard). null when nothing is published, so the section hides.
const { data: nowData } = await useFetch<{ now: any }>('/api/public/now', { key: 'home-now' })
const now = computed(() => nowData.value?.now ?? null)
const nowUpdated = computed(() => {
  const d = now.value?.updated_at ? new Date(now.value.updated_at) : null
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : ''
})

const featured = computed(() => (projects.value || []).filter((p: any) => !p.hidden).slice(0, 3))
const galleryThumbs = computed(() => (galleryData.value || []).slice(0, 4))
const journey = computed(() => (timeline.value || []).slice(0, 6))
const honours = computed(() => (achievements.value || []).slice(0, 5))

const stats = computed(() => [
  { n: (projects.value || []).length, label: 'Shipped projects' },
  { n: (achievements.value || []).length, label: 'Recognitions' },
  { n: (timeline.value || []).length, label: 'Chapters so far' },
])

// Editable in Admin → Profile & site text (falls back to the original text)
const site = useSiteContent()
const capabilities = computed(() => site.value.home.capabilities)
const profile = computed(() => site.value.profile)

const prompts = [
  'What is Dinesh building right now?',
  'Which tech stack does he use most?',
  'Tell me about VibeSync.',
  'What has he achieved so far?',
]
const draft = ref('')
function askChitti(q?: string) {
  const question = (q ?? draft.value).trim()
  navigateTo(question ? { path: '/ask', query: { q: question } } : '/ask')
}

function galleryThumb(item: any) {
  return cld(item.type === 'video' ? (item.poster || item.src) : item.src, 700)
}

// Hero intro choreography (headline handled by SplitWords)
const hero = ref<HTMLElement | null>(null)
const coreReady = ref(false)
const coreFallback = ref(false)
onMounted(async () => {
  const el = hero.value
  if (!el) return
  const items = el.querySelectorAll<HTMLElement>('[data-intro]')
  if (prefersReducedMotion()) {
    items.forEach(i => (i.style.opacity = '1'))
    return
  }
  const { default: gsap } = await import('gsap')
  gsap.fromTo(items, { opacity: 0, y: 18 }, {
    opacity: 1, y: 0, duration: MOTION.slow, ease: MOTION.ease, stagger: 0.09, delay: 0.55,
  })
})
</script>

<template>
  <div>
    <!-- ═══════════════════════ HERO ═══════════════════════ -->
    <section
      ref="hero"
      class="relative isolate flex min-h-[100svh] flex-col overflow-hidden"
      aria-labelledby="hero-title"
    >
      <!-- atmosphere -->
      <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div class="absolute inset-0 bg-[radial-gradient(60%_55%_at_70%_45%,rgba(91,95,239,0.16),transparent_70%)]" />
        <div class="absolute inset-0 bg-[radial-gradient(40%_35%_at_78%_62%,rgba(255,180,107,0.07),transparent_70%)]" />
        <div class="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink-0" />
      </div>

      <ClientOnly>
        <NeuralCoreStatic v-if="coreFallback" class="-z-[5]" />
        <NeuralCore
          v-else
          class="-z-[5] transition-opacity duration-900"
          :class="coreReady ? 'opacity-100' : 'opacity-0'"
          @ready="coreReady = true"
          @unsupported="coreFallback = true"
        />
      </ClientOnly>

      <div class="shell relative flex flex-1 flex-col justify-end pb-10 pt-[calc(var(--header-h)+2rem)] md:justify-center md:pb-0">
        <div class="max-w-[52rem] pt-[38vh] md:pt-0">
          <p class="eyebrow mb-6 flex items-center gap-3" data-intro>
            <span class="inline-block h-px w-8 bg-bone/30" />
            Dinesh R — Frontend &amp; Applied AI Engineer
          </p>

          <SplitWords
            id="hero-title"
            tag="h1"
            intro
            :delay="0.15"
            :stagger="0.08"
            class="display text-display-lg text-balance"
            :segments="[
              { text: 'Interfaces', br: true },
              { text: 'that' },
              { text: 'think.', class: 'serif-em text-ion' },
            ]"
          />

          <p v-if="site.home.lede" class="lede mt-8 text-pretty" data-intro>{{ site.home.lede }}</p>
          <p v-else class="lede mt-8 text-pretty" data-intro>
            I'm Dinesh, a frontend engineer and M.Tech CSE student at SSN College of Engineering.
            I build fast, considered web products, and lately the AI that lives inside them.
          </p>

          <div class="mt-10 flex flex-wrap items-center gap-3" data-intro>
            <NuxtLink to="/projects" class="btn-primary">
              See selected work <span class="btn-arrow" aria-hidden="true">→</span>
            </NuxtLink>
            <NuxtLink to="/ask" class="btn-ghost">
              <span class="relative flex h-2 w-2">
                <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-signal opacity-60 motion-reduce:hidden" />
                <span class="relative inline-flex h-2 w-2 rounded-full bg-signal" />
              </span>
              Talk to Chitti
            </NuxtLink>
          </div>
        </div>

        <!-- figure caption for the core -->
        <p class="pointer-events-none absolute right-[var(--gutter)] top-[calc(var(--header-h)+1.5rem)] hidden text-right font-mono text-[11px] uppercase leading-5 tracking-[0.14em] text-bone-faint lg:block" data-intro>
          Fig. 01 — Chitti<br>
          <span class="text-bone-dim">Neural core · rendered live</span>
        </p>
      </div>

      <!-- meta rail -->
      <div class="shell relative pb-8" data-intro>
        <div class="hairline mb-6" />
        <dl class="grid grid-cols-2 gap-x-6 gap-y-5 md:grid-cols-4">
          <div>
            <dt class="eyebrow text-bone-faint">Based in</dt>
            <dd class="mt-1.5 text-sm text-bone">{{ profile.location }}</dd>
          </div>
          <div>
            <dt class="eyebrow text-bone-faint">Studying</dt>
            <dd class="mt-1.5 text-sm text-bone">{{ profile.studying }}</dd>
          </div>
          <div>
            <dt class="eyebrow text-bone-faint">Focus</dt>
            <dd class="mt-1.5 text-sm text-bone">{{ profile.focus }}</dd>
          </div>
          <div>
            <dt class="eyebrow text-bone-faint">Status</dt>
            <dd class="mt-1.5 flex items-center gap-2 text-sm text-bone">
              <span class="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden="true" />
              {{ profile.availability }}
            </dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- ═══════════════════════ 01 · INTRO ═══════════════════════ -->
    <section class="section shell" aria-labelledby="intro-label">
      <div class="grid gap-12 lg:grid-cols-12">
        <div class="lg:col-span-3">
          <p id="intro-label" class="eyebrow-index">01 — Intro</p>
        </div>
        <div class="lg:col-span-9">
          <ScrubText
            class="font-display text-[clamp(1.6rem,3.4vw,3rem)] font-normal leading-[1.18] tracking-[-0.015em] text-bone text-pretty"
            :text="site.home.intro"
            :accent="['craft', 'intent', 'smarter']"
          />

          <dl class="mt-16 grid grid-cols-3 gap-6 border-t border-line pt-8" v-reveal="{ stagger: '[data-r]' }">
            <div v-for="s in stats" :key="s.label" data-r>
              <dd class="font-display text-[clamp(2.5rem,6vw,4.5rem)] font-medium leading-none text-bone">{{ pad2(s.n) }}</dd>
              <dt class="eyebrow mt-3">{{ s.label }}</dt>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════ NOW (hidden when nothing is published) ═══════════════════════ -->
    <section v-if="now?.title" class="section shell pt-0" aria-labelledby="now-title">
      <div
        class="grid overflow-hidden rounded-panel border border-line bg-ink-1"
        :class="now.media ? 'lg:grid-cols-12' : ''"
      >
        <div class="flex flex-col justify-center gap-5 p-7 md:p-10" :class="now.media ? 'lg:col-span-5' : 'max-w-3xl'">
          <p class="eyebrow flex items-center gap-2">
            <span class="inline-block h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
            What I'm doing now
            <span v-if="nowUpdated" class="text-bone-faint">· {{ nowUpdated }}</span>
          </p>
          <h2 id="now-title" class="display text-[clamp(1.6rem,3vw,2.5rem)] leading-[1.1] text-balance">{{ now.title }}</h2>
          <p v-if="now.description" class="whitespace-pre-line text-bone-dim text-pretty">{{ now.description }}</p>
        </div>
        <div v-if="now.media" class="relative min-h-[240px] bg-ink-2 lg:col-span-7">
          <video
            v-if="now.media.type === 'video'"
            :src="now.media.src"
            :poster="now.media.poster ? cld(now.media.poster, 1400) : undefined"
            controls
            playsinline
            preload="none"
            class="absolute inset-0 h-full w-full bg-black object-contain"
          />
          <img
            v-else
            :src="cld(now.media.src, 1400)"
            :alt="now.title"
            loading="lazy"
            decoding="async"
            class="absolute inset-0 h-full w-full object-cover"
          >
        </div>
      </div>
    </section>

    <!-- ═══════════════════════ 02 · SELECTED WORK ═══════════════════════ -->
    <section class="section shell pt-0" aria-labelledby="work-title">
      <div class="mb-14 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p class="eyebrow-index mb-5">02 — Selected work</p>
          <SplitWords id="work-title" class="display text-display-md" :segments="[{ text: 'Products,' }, { text: 'not assignments.', class: 'serif-em text-bone-dim' }]" />
        </div>
        <NuxtLink to="/projects" class="link-u pb-1 text-sm text-bone-dim hover:text-bone">All case studies →</NuxtLink>
      </div>

      <div class="space-y-6 lg:space-y-0">
        <article
          v-for="(p, i) in featured"
          :key="p.id"
          class="work-card lg:sticky"
          :style="{ top: `calc(var(--header-h) + ${24 + i * 28}px)` }"
        >
          <NuxtLink
            :to="`/projects#${projectAnchor(p)}`"
            data-cursor="Case study"
            class="group grid overflow-hidden rounded-panel border border-line bg-ink-1 transition-colors duration-400 hover:border-line-strong lg:mb-10 lg:min-h-[560px] lg:grid-cols-12"
          >
            <div class="flex flex-col justify-between gap-10 p-7 md:p-10 lg:col-span-5">
              <div>
                <div class="flex items-center justify-between font-mono text-xs text-bone-faint">
                  <span>{{ pad2(i + 1) }} / {{ pad2(featured.length) }}</span>
                  <span :class="p.ongoing ? 'text-signal' : ''">{{ p.ongoing ? '● In progress' : projectRange(p) }}</span>
                </div>
                <h3 class="display mt-8 text-[clamp(1.75rem,3vw,2.75rem)] leading-[1.05] text-balance">{{ p.title }}</h3>
                <p class="mt-5 line-clamp-4 max-w-md text-bone-dim">{{ plain(p.short) }}</p>
              </div>
              <div>
                <ul class="flex flex-wrap gap-2">
                  <li v-for="t in (p.tech || []).slice(0, 5)" :key="t" class="chip">{{ t }}</li>
                  <li v-if="(p.tech || []).length > 5" class="chip border-transparent">+{{ p.tech.length - 5 }}</li>
                </ul>
                <span class="mt-8 inline-flex items-center gap-2 text-sm text-bone">
                  Read case study
                  <span class="transition-transform duration-400 ease-out-expo group-hover:translate-x-1" aria-hidden="true">→</span>
                </span>
              </div>
            </div>
            <div class="relative min-h-[260px] overflow-hidden bg-ink-2 lg:col-span-7">
              <img
                v-if="p.image"
                :src="cld(p.image, 1400)"
                :alt="`${p.title} preview`"
                :style="{ viewTransitionName: `project-media-${p.id}` }"
                loading="lazy"
                decoding="async"
                class="absolute inset-0 h-full w-full object-cover transition-transform duration-[1200ms] ease-out-expo group-hover:scale-[1.03]"
              >
              <div class="absolute inset-0 bg-gradient-to-r from-ink-1/60 via-transparent to-transparent lg:from-ink-1/80" />
            </div>
          </NuxtLink>
        </article>

        <p v-if="!featured.length" class="panel p-10 text-center text-bone-dim">Projects are on their way.</p>
      </div>
    </section>

    <!-- ═══════════════════════ 03 · CAPABILITIES ═══════════════════════ -->
    <section class="section shell pt-0" aria-labelledby="cap-title">
      <div class="grid gap-12 lg:grid-cols-12">
        <div class="lg:col-span-4">
          <p class="eyebrow-index mb-5">03 — Capabilities</p>
          <SplitWords id="cap-title" class="display text-display-sm" :segments="[{ text: 'Full-stack,' }, { text: 'front-of-house', class: 'serif-em' }, { text: 'by heart.' }]" />
        </div>
        <ol class="lg:col-span-8" v-reveal="{ stagger: '[data-r]', each: 0.12 }">
          <li v-for="(c, i) in capabilities" :key="c.title" data-r class="grid gap-4 border-t border-line py-9 md:grid-cols-[4rem_1fr_1.2fr] md:gap-8">
            <span class="font-mono text-xs text-bone-faint">{{ pad2(i + 1) }}</span>
            <div>
              <h3 class="font-display text-2xl font-medium text-bone">{{ c.title }}</h3>
              <p class="mt-3 max-w-sm text-sm leading-relaxed text-bone-dim">{{ c.line }}</p>
            </div>
            <ul class="grid grid-cols-2 gap-x-6 gap-y-2 self-start font-mono text-[13px] text-bone-dim">
              <li v-for="item in c.items" :key="item" class="flex items-center gap-2">
                <span class="h-px w-3 bg-ion/60" aria-hidden="true" />{{ item }}
              </li>
            </ul>
          </li>
        </ol>
      </div>
    </section>

    <!-- ═══════════════════════ 04 · RECOGNITION ═══════════════════════ -->
    <section v-if="honours.length" class="section relative overflow-hidden border-y border-line bg-ink-1" aria-labelledby="rec-title">
      <div class="pointer-events-none absolute -right-40 top-0 h-[520px] w-[520px] rounded-full bg-ember/[0.06] blur-3xl" aria-hidden="true" />
      <div class="shell relative">
        <div class="mb-14 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p class="eyebrow mb-5 text-ember">04 — Recognition</p>
            <SplitWords id="rec-title" class="display text-display-md" :segments="[{ text: 'Earned,' }, { text: 'quietly.', class: 'serif-em text-ember' }]" />
          </div>
          <NuxtLink to="/achievements" class="link-u pb-1 text-sm text-bone-dim hover:text-bone">The full record →</NuxtLink>
        </div>

        <ul v-reveal="{ stagger: '[data-r]', each: 0.07 }">
          <li v-for="a in honours" :key="a.id" data-r>
            <NuxtLink
              to="/achievements"
              class="group grid grid-cols-[4.5rem_1fr_auto] items-baseline gap-4 border-t border-line py-6 transition-colors duration-400 hover:bg-white/[0.015] md:grid-cols-[7rem_1fr_10rem_2rem] md:gap-8"
            >
              <span class="font-mono text-sm text-ember/80">{{ yearOf(a.achieved_at || a.year) }}</span>
              <span class="font-display text-lg leading-snug text-bone transition-transform duration-400 ease-out-expo group-hover:translate-x-1 md:text-2xl">{{ a.title }}</span>
              <span class="hidden font-mono text-xs uppercase tracking-[0.12em] text-bone-faint md:block">{{ a.type }}</span>
              <span class="text-bone-faint transition-colors group-hover:text-ember" aria-hidden="true">↗</span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══════════════════════ 05 · JOURNEY ═══════════════════════ -->
    <section v-if="journey.length" class="section" aria-labelledby="journey-title">
      <div class="shell mb-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p class="eyebrow-index mb-5">05 — Journey</p>
          <SplitWords id="journey-title" class="display text-display-md" :segments="[{ text: 'From a village school' }, { text: 'to here.', class: 'serif-em text-bone-dim' }]" />
        </div>
        <NuxtLink to="/timeline" class="btn-ghost">
          <PlayIcon class="h-4 w-4" aria-hidden="true" /> Play the story
        </NuxtLink>
      </div>

      <div class="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto px-[var(--gutter)] pb-4 [scroll-padding-inline:var(--gutter)]">
        <NuxtLink
          v-for="item in journey"
          :key="item.id"
          to="/timeline"
          data-cursor="Read"
          class="group relative flex w-[78vw] max-w-[360px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-card border border-line bg-ink-1 p-6 transition-colors duration-400 hover:border-line-strong sm:w-[46vw]"
          style="min-height: 340px"
        >
          <img
            v-if="item.image"
            :src="cld(item.image, 720)"
            alt=""
            loading="lazy"
            class="absolute inset-0 h-full w-full object-cover opacity-25 grayscale transition-all duration-[900ms] ease-out-expo group-hover:scale-105 group-hover:opacity-40 group-hover:grayscale-0"
          >
          <div class="absolute inset-0 bg-gradient-to-t from-ink-1 via-ink-1/70 to-ink-1/20" />
          <span class="relative font-display text-6xl font-medium leading-none text-transparent [-webkit-text-stroke:1px_rgba(236,232,225,0.35)]">{{ yearOf(item.date) || item.year }}</span>
          <div class="relative">
            <h3 class="font-display text-xl leading-snug text-bone">{{ item.title }}</h3>
            <p class="mt-2 line-clamp-2 text-sm text-bone-dim">{{ plain(item.description) }}</p>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- ═══════════════════════ 06 · CHITTI ═══════════════════════ -->
    <section class="section shell pt-0" aria-labelledby="chitti-title">
      <div class="relative overflow-hidden rounded-panel border border-line bg-ink-1 p-7 md:p-14" v-reveal>
        <div class="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_80%_at_100%_0%,rgba(91,95,239,0.18),transparent_70%)]" aria-hidden="true" />
        <div class="relative grid gap-12 lg:grid-cols-2 lg:items-center">
          <div>
            <p class="eyebrow-index mb-5">06 — Chitti</p>
            <h2 id="chitti-title" class="display text-display-sm text-balance">
              Ask the portfolio <span class="serif-em text-ion">itself.</span>
            </h2>
            <p class="mt-6 max-w-md text-bone-dim">
              Chitti is a retrieval-augmented assistant I built into this site. It answers from my real projects,
              timeline and achievements, and shows its sources. If it doesn't know, it tells you, and passes your question to me.
            </p>
            <ul class="mt-8 flex flex-wrap gap-x-6 gap-y-2 font-mono text-xs text-bone-faint">
              <li>RAG · pgvector</li><li>Hybrid search</li><li>Cited answers</li><li>Human fallback</li>
            </ul>
          </div>

          <form class="rounded-card border border-line-strong bg-ink-0/70 p-3 shadow-float backdrop-blur" @submit.prevent="askChitti()">
            <div class="flex items-center gap-2 border-b border-line px-3 pb-3 pt-1">
              <span class="h-2 w-2 rounded-full bg-signal" aria-hidden="true" />
              <span class="font-mono text-[11px] uppercase tracking-[0.14em] text-bone-dim">Chitti · online</span>
            </div>
            <div class="flex flex-wrap gap-2 p-3">
              <button
                v-for="q in prompts"
                :key="q"
                type="button"
                class="rounded-full border border-line px-3.5 py-2 text-left text-sm text-bone-dim transition-colors duration-250 hover:border-ion/50 hover:text-bone"
                @click="askChitti(q)"
              >{{ q }}</button>
            </div>
            <label class="flex items-center gap-2 rounded-2xl border border-line bg-ink-1 p-2 pl-4 focus-within:border-ion/50">
              <span class="sr-only">Ask Chitti a question</span>
              <input v-model="draft" type="text" placeholder="Ask anything about Dinesh…" class="min-w-0 flex-1 bg-transparent py-2 text-bone placeholder:text-bone-faint focus:outline-none">
              <button type="submit" class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-bone text-ink-0 transition-transform duration-250 hover:scale-105" aria-label="Ask">
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </button>
            </label>
          </form>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════ 07 · ELSEWHERE ═══════════════════════ -->
    <section class="section shell pt-0" aria-labelledby="else-title">
      <div class="mb-12">
        <p class="eyebrow-index mb-5">07 — Elsewhere</p>
        <h2 id="else-title" class="display text-display-sm">Notes &amp; <span class="serif-em">frames.</span></h2>
      </div>
      <div class="grid gap-6 lg:grid-cols-12">
        <div class="lg:col-span-7">
          <SocialCarousel />
        </div>
        <div class="lg:col-span-5">
          <div class="grid h-full grid-cols-2 gap-3">
            <NuxtLink
              v-for="(g, i) in galleryThumbs"
              :key="g.id"
              to="/gallery"
              data-cursor="View"
              class="group relative overflow-hidden rounded-card border border-line bg-ink-2"
              :class="i === 0 ? 'col-span-2 aspect-[16/10]' : 'aspect-square'"
            >
              <img :src="galleryThumb(g)" :alt="g.title || 'Gallery frame'" loading="lazy" class="h-full w-full object-cover transition-transform duration-[1200ms] ease-out-expo group-hover:scale-105">
              <span class="absolute bottom-3 left-3 rounded-full bg-ink-0/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone backdrop-blur">{{ g.title }}</span>
            </NuxtLink>
            <NuxtLink
              to="/gallery"
              class="group flex flex-col justify-between rounded-card border border-dashed border-line-strong p-5 text-bone-dim transition-colors hover:border-bone/40 hover:text-bone"
              :class="galleryThumbs.length === 0 ? 'col-span-2 aspect-[16/10]' : 'aspect-square'"
            >
              <span class="eyebrow">Gallery</span>
              <span class="font-display text-xl">Open the archive <span class="inline-block transition-transform group-hover:translate-x-1">→</span></span>
            </NuxtLink>
          </div>
        </div>
      </div>
    </section>

    <!-- ═══════════════════════ CLOSE ═══════════════════════ -->
    <section class="section shell pt-0" aria-labelledby="close-title">
      <div class="border-t border-line pt-16 md:pt-24">
        <p class="eyebrow-index mb-8">08 — Contact</p>
        <SplitWords
          id="close-title"
          class="display text-display-lg text-balance"
          :segments="[{ text: 'Let’s build', br: true }, { text: 'something' }, { text: 'considered.', class: 'serif-em text-ion' }]"
        />
        <div class="mt-12 flex flex-wrap items-center gap-4" v-reveal>
          <NuxtLink to="/contact" class="btn-primary">Start a conversation <span class="btn-arrow" aria-hidden="true">→</span></NuxtLink>
          <a href="/Dinesh_Resume.pdf" target="_blank" rel="noopener" class="btn-ghost">Résumé (PDF)</a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
@media (min-width: 1024px) {
  /* stacked product cards: each one settles over the previous as you scroll */
  .work-card + .work-card { margin-top: -2px; }
}
</style>
