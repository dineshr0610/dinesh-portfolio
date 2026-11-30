<script setup>
import { PlayIcon } from '@heroicons/vue/24/outline'
import StoryPlayer from '~/components/StoryPlayer.vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import { useCinematicAudio } from '~/composables/useCinematicAudio'
import { cld, pad2 } from '~/utils/media'

useHead({ title: 'Journey — Dinesh R' })

const { initAudio, playSfx } = useCinematicAudio()

const { data: timeline, pending, error } = await useAsyncData(
  'public-timeline',
  async () => {
    const data = await $fetch('/api/public/timeline')
    return data
  }
)

onMounted(() => {
  initAudio()
})

const showStory = ref(false)
const storyEvents = computed(() => {
  if (!timeline.value) return []
  return [...timeline.value].sort((a, b) => new Date(a.date) - new Date(b.date))
})

const playing = reactive({})

// Chronological chapters, grouped by year (story order)
const grouped = computed(() => {
  const map = {}
  for (const item of storyEvents.value) {
    const year = new Date(item.date).getFullYear()
    ;(map[year] ||= []).push(item)
  }
  return Object.entries(map).sort((a, b) => Number(a[0]) - Number(b[0]))
})

const chapterIndex = computed(() => {
  const idx = {}
  storyEvents.value.forEach((e, i) => { idx[e.id] = i + 1 })
  return idx
})

const collage = computed(() => storyEvents.value.map(e => (e.media && e.media.type === 'image' && e.media.src) || e.image).filter(Boolean).slice(-4))
const span = computed(() => {
  const ys = grouped.value.map(([y]) => y)
  return ys.length ? `${ys[0]} — ${ys[ys.length - 1]}` : ''
})

function formatDate(d) {
  if (!d) return ''
  try {
    const dt = new Date(d)
    if (isNaN(dt.getTime())) return d
    return dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  } catch {
    return d
  }
}

function play(id) {
  playing[id] = true
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-tl-id="${id}"] video`)
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

function openStory() {
  playSfx('ui')
  showStory.value = true
}
</script>

<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <!-- ═══ Header ═══ -->
    <header class="shell pb-16">
      <p class="eyebrow-index mb-8">Journey <template v-if="span">· {{ span }}</template></p>
      <SplitWords
        tag="h1"
        intro
        class="display max-w-5xl text-display-lg text-balance"
        :segments="[{ text: 'Chapter by', br: true }, { text: 'chapter.', class: 'serif-em text-ion' }]"
      />
    </header>

    <!-- ═══ Story launcher ═══ -->
    <section class="shell pb-[var(--section-y)]">
      <button
        type="button"
        class="group relative flex min-h-[340px] w-full flex-col justify-end overflow-hidden rounded-panel border border-line-strong bg-ink-1 p-8 text-left md:min-h-[420px] md:p-12"
        v-reveal="{ y: 40 }"
        data-cursor="Play"
        @click="openStory"
      >
        <div class="absolute inset-0 grid grid-cols-4" aria-hidden="true">
          <div v-for="(src, i) in collage" :key="i" class="overflow-hidden">
            <img :src="cld(src, 700)" alt="" loading="lazy" class="h-full w-full scale-110 object-cover opacity-30 blur-[2px] grayscale transition-all duration-[1600ms] ease-out-expo group-hover:scale-100 group-hover:opacity-45 group-hover:blur-0">
          </div>
        </div>
        <div class="absolute inset-0 bg-gradient-to-t from-ink-0 via-ink-0/70 to-ink-0/20" />
        <div class="absolute inset-x-0 top-0 h-10 bg-ink-0 transition-transform duration-900 ease-out-expo group-hover:-translate-y-full" aria-hidden="true" />
        <div class="absolute inset-x-0 bottom-0 h-10 bg-ink-0 transition-transform duration-900 ease-out-expo group-hover:translate-y-full" aria-hidden="true" />

        <div class="relative flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p class="eyebrow mb-4 text-bone-dim">The cinematic cut · {{ storyEvents.length }} scenes · sound on</p>
            <p class="font-display text-[clamp(2rem,4.5vw,3.75rem)] leading-none text-bone">Play my <span class="serif-em text-ion">story</span></p>
          </div>
          <span class="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-bone text-ink-0 transition-transform duration-600 ease-out-expo group-hover:scale-110" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="ml-1 h-7 w-7" fill="currentColor"><path d="M7 4.5v15l13-7.5z" /></svg>
          </span>
        </div>
      </button>
    </section>

    <!-- Story Player (unchanged component) -->
    <Teleport to="body">
      <Transition name="fade">
        <StoryPlayer
          v-if="showStory"
          :model-value="showStory"
          :events="storyEvents"
          @close="showStory = false"
        />
      </Transition>
    </Teleport>

    <!-- ═══ Chapters ═══ -->
    <section class="shell pb-[var(--section-y)]">
      <div v-if="pending" class="py-20 text-bone-faint">Loading chapters…</div>
      <div v-else-if="error" class="py-20 text-bone-dim">The timeline couldn’t be loaded right now.</div>
      <div v-else-if="grouped.length === 0" class="py-20 text-bone-dim">No chapters yet.</div>

      <div v-else class="relative">
        <!-- spine -->
        <div class="absolute bottom-0 left-[7px] top-0 w-px bg-gradient-to-b from-ion/40 via-line to-transparent lg:left-[calc(25%+7px)]" aria-hidden="true" />

        <div v-for="[year, items] in grouped" :key="year" class="relative grid gap-6 pb-16 lg:grid-cols-4 lg:gap-0">
          <div class="pl-8 lg:pl-0 lg:pr-10">
            <p class="font-display text-[clamp(3rem,6vw,5.5rem)] font-medium leading-none text-bone lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:text-right">{{ year }}</p>
          </div>

          <div class="space-y-14 lg:col-span-3">
            <article
              v-for="item in items"
              :key="item.id"
              class="relative pl-8 lg:pl-16"
              :aria-labelledby="'tl-' + item.id"
              :data-tl-id="item.id"
              v-reveal
            >
              <span class="absolute left-0 top-2 grid h-[15px] w-[15px] place-items-center rounded-full border border-ion/60 bg-ink-0" aria-hidden="true">
                <span class="h-[5px] w-[5px] rounded-full bg-ion" />
              </span>

              <div class="grid gap-8 xl:grid-cols-[1fr_20rem]">
                <div>
                  <p class="font-mono text-xs uppercase tracking-[0.12em] text-bone-faint">
                    Ch. {{ pad2(chapterIndex[item.id] || 0) }} · {{ formatDate(item.date) }}
                  </p>
                  <h2 :id="'tl-' + item.id" class="mt-3 font-display text-[clamp(1.5rem,2.4vw,2.1rem)] leading-tight text-bone text-balance">{{ item.title }}</h2>
                  <p v-if="item.subtitle" class="mt-2 text-ion">{{ item.subtitle }}</p>
                  <div v-if="item.description" class="rich mt-5 max-w-prose" v-html="item.description" />
                  <ul v-if="item.tags && item.tags.length" class="mt-6 flex flex-wrap gap-2">
                    <li v-for="t in item.tags" :key="t" class="chip">{{ t }}</li>
                  </ul>
                </div>

                <!-- Media -->
                <div v-if="item.media || item.image" class="xl:pt-7">
                  <template v-if="item.media && item.media.type === 'video'">
                    <div class="relative aspect-video overflow-hidden rounded-card border border-line bg-ink-2">
                      <video v-if="playing[item.id]" class="h-full w-full object-contain" controls playsinline :poster="item.media.poster || item.image" preload="metadata">
                        <source :src="item.media.src" type="video/mp4">
                      </video>
                      <template v-else>
                        <img :src="cld(item.media.poster || item.image, 700)" :alt="item.title + ' poster'" class="h-full w-full object-cover opacity-75" loading="lazy">
                        <button class="group absolute inset-0 grid place-items-center" :aria-label="`Play video for ${item.title}`" @click="play(item.id)">
                          <span class="grid h-14 w-14 place-items-center rounded-full bg-bone/90 text-ink-0 transition-transform duration-400 group-hover:scale-110"><PlayIcon class="ml-0.5 h-6 w-6" aria-hidden="true" /></span>
                        </button>
                      </template>
                    </div>
                  </template>
                  <div v-else class="group aspect-[4/3] overflow-hidden rounded-card border border-line bg-ink-2">
                    <img
                      :src="cld((item.media && item.media.src) || item.image, 700)"
                      :alt="item.title"
                      loading="lazy"
                      class="h-full w-full object-cover grayscale-[40%] transition-[transform,filter] duration-[1200ms] ease-out-expo group-hover:scale-105 group-hover:grayscale-0"
                    >
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>

        <div class="relative pl-8 lg:ml-[25%] lg:pl-16">
          <span class="absolute left-0 top-1.5 h-[15px] w-[15px] rounded-full bg-ion shadow-glow-ion lg:left-0" aria-hidden="true" />
          <p class="font-display text-2xl text-bone">And the next chapter is being written.</p>
          <NuxtLink to="/contact" class="link-u mt-3 inline-block text-bone-dim hover:text-bone">Be part of it →</NuxtLink>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.5s var(--ease-out);
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
