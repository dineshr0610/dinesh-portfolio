<script setup>
import { PlayIcon, XMarkIcon, ArrowLeftIcon, ArrowRightIcon } from '@heroicons/vue/24/outline'
import StoryPlayer from '~/components/StoryPlayer.vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import { useCinematicAudio } from '~/composables/useCinematicAudio'
import { cld, pad2 } from '~/utils/media'

useHead({ title: 'Gallery — Dinesh R' })

const { initAudio, playSfx } = useCinematicAudio()

// Fetch Data (unchanged endpoint)
const { data: itemsData, pending: loading, error: fetchError } = await useAsyncData('public-gallery', () => $fetch('/api/public/gallery'))

const items = computed(() => Array.isArray(itemsData.value) ? itemsData.value : [])
const error = computed(() => fetchError.value?.message || null)

// Editorial rhythm: column span + aspect cycle (desktop). Mobile is a single calm column.
const RHYTHM = [
  { span: 'lg:col-span-7', aspect: 'aspect-[4/3]' },
  { span: 'lg:col-span-5 lg:mt-24', aspect: 'aspect-[4/5]' },
  { span: 'lg:col-span-4', aspect: 'aspect-square' },
  { span: 'lg:col-span-8', aspect: 'aspect-[16/10]' },
  { span: 'lg:col-span-5', aspect: 'aspect-[4/5]' },
  { span: 'lg:col-span-7 lg:-mt-16', aspect: 'aspect-[4/3]' },
]
function slot(i) {
  if (items.value.length === 1) return { span: 'lg:col-span-12', aspect: 'aspect-[21/9]' }
  return RHYTHM[i % RHYTHM.length]
}

// 🎬 Story Mode
const showStory = ref(false)

const storyEvents = computed(() => {
  if (!items.value) return []
  const sorted = [...items.value].sort((a, b) => new Date(a.date) - new Date(b.date))
  return sorted.map(item => ({
    date: new Date(item.date).getFullYear().toString(),
    title: item.title,
    description: item.description || item.short || '',
    image: item.type === 'video' ? item.poster : item.src,
    media: item.type === 'video' ? { type: 'video', src: item.src, poster: item.poster } : { type: 'image', src: item.src }
  }))
})

function openStory() {
  playSfx('ui') // Unlock Audio Context
  showStory.value = true
}

// Lightbox
const active = ref(null)
const activeMediaReady = ref(false)
const touchStartX = ref(0)

const activeIndex = computed(() => {
  if (!active.value) return -1
  return items.value.findIndex(item => item.id === active.value.id)
})

function getThumbnail(item, w = 1200) {
  return cld(item.type === 'image' ? item.src : (item.poster || item.src), w)
}

function formatDate(d, opts = { month: 'short', year: 'numeric' }) {
  if (!d) return ''
  const dt = new Date(d)
  return Number.isNaN(dt.getTime()) ? '' : dt.toLocaleDateString('en-GB', opts)
}

function preloadImage(src) {
  if (!src) return
  const image = new Image()
  image.src = src
}

function openLightbox(item) {
  active.value = item
  activeMediaReady.value = false
  const currentIndex = items.value.findIndex(candidate => candidate.id === item.id)
  const next = items.value[(currentIndex + 1) % items.value.length]
  const prev = items.value[(currentIndex - 1 + items.value.length) % items.value.length]
  preloadImage(next && getThumbnail(next, 2000))
  preloadImage(prev && getThumbnail(prev, 2000))
  document.documentElement.style.overflow = 'hidden'
}

function closeLightbox() {
  active.value = null
  activeMediaReady.value = false
  document.documentElement.style.overflow = ''
}

function nextItem() {
  if (!items.value.length || activeIndex.value < 0) return
  openLightbox(items.value[(activeIndex.value + 1) % items.value.length])
}

function prevItem() {
  if (!items.value.length || activeIndex.value < 0) return
  openLightbox(items.value[(activeIndex.value - 1 + items.value.length) % items.value.length])
}

function onTouchStart(event) {
  touchStartX.value = event.changedTouches?.[0]?.clientX ?? 0
}

function onTouchEnd(event) {
  const delta = (event.changedTouches?.[0]?.clientX ?? 0) - touchStartX.value
  if (Math.abs(delta) < 50) return
  delta < 0 ? nextItem() : prevItem()
}

function onKey(e) {
  if (!active.value) return
  if (e.key === 'Escape') closeLightbox()
  if (e.key === 'ArrowRight') nextItem()
  if (e.key === 'ArrowLeft') prevItem()
}

onMounted(() => {
  initAudio()
  window.addEventListener('keydown', onKey)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.documentElement.style.overflow = ''
})
</script>

<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <header class="shell flex flex-col gap-10 pb-16 md:flex-row md:items-end md:justify-between md:pb-24">
      <div>
        <p class="eyebrow-index mb-8">Gallery · {{ pad2(items.length) }} frames</p>
        <SplitWords
          tag="h1"
          intro
          class="display text-display-lg"
          :segments="[{ text: 'Frames', br: true }, { text: 'worth', class: 'serif-em' }, { text: 'keeping.' }]"
        />
      </div>
      <button v-if="items.length" type="button" class="btn-ghost self-start md:self-auto" @click="openStory">
        <PlayIcon class="h-4 w-4" aria-hidden="true" /> Watch as a film
      </button>
    </header>

    <Teleport to="body">
      <Transition name="fade">
        <StoryPlayer
          v-if="showStory"
          :model-value="showStory"
          :events="storyEvents"
          audio-mode="gallery"
          @close="showStory = false"
        />
      </Transition>
    </Teleport>

    <section class="shell pb-[var(--section-y)]">
      <div v-if="loading" class="py-20 text-bone-faint">Developing…</div>
      <div v-else-if="error" class="py-20 text-bone-dim">The gallery couldn’t be loaded right now.</div>
      <div v-else-if="items.length === 0" class="py-20 text-bone-dim">The archive is empty for now.</div>

      <div v-else class="grid grid-cols-1 gap-x-6 gap-y-14 lg:grid-cols-12">
        <figure
          v-for="(item, i) in items"
          :key="item.id"
          :class="slot(i).span"
          v-reveal="{ y: 50 }"
        >
          <button
            type="button"
            class="group relative block w-full overflow-hidden rounded-card bg-ink-2"
            :class="slot(i).aspect"
            :aria-label="`Open ${item.title || 'frame'}`"
            :data-cursor="item.type === 'video' ? 'Play' : 'View'"
            @click="openLightbox(item)"
          >
            <img
              :src="getThumbnail(item)"
              :srcset="`${getThumbnail(item, 700)} 700w, ${getThumbnail(item, 1200)} 1200w, ${getThumbnail(item, 2000)} 2000w`"
              sizes="(min-width: 1024px) 60vw, 92vw"
              loading="lazy"
              decoding="async"
              :alt="item.title || ''"
              class="h-full w-full object-cover transition-transform duration-[1600ms] ease-out-expo group-hover:scale-[1.04]"
            >
            <span class="absolute inset-0 bg-ink-0/0 transition-colors duration-600 group-hover:bg-ink-0/20" />
            <span v-if="item.type === 'video'" class="absolute right-4 top-4 rounded-full bg-ink-0/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-bone backdrop-blur"><span class="inline-flex items-center gap-1.5"><PlayIcon class="h-3 w-3" aria-hidden="true" /> Film</span></span>
          </button>
          <figcaption class="mt-4 flex items-baseline justify-between gap-6">
            <span>
              <span class="font-mono text-[11px] text-bone-faint">{{ pad2(i + 1) }}</span>
              <span class="ml-3 font-display text-lg text-bone">{{ item.title }}</span>
            </span>
            <span class="shrink-0 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">{{ formatDate(item.date) }}</span>
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- Lightbox -->
    <Teleport to="body">
      <Transition name="lightbox">
        <div
          v-if="active"
          class="fixed inset-0 z-modal flex flex-col bg-ink-0/[0.97] backdrop-blur"
          role="dialog"
          aria-modal="true"
          :aria-label="active.title || 'Gallery item'"
          @touchstart.passive="onTouchStart"
          @touchend.passive="onTouchEnd"
        >
          <div class="shell flex h-16 shrink-0 items-center justify-between">
            <span class="font-mono text-xs text-bone-faint">{{ pad2(activeIndex + 1) }} / {{ pad2(items.length) }}</span>
            <button class="grid h-10 w-10 place-items-center rounded-full border border-line-strong text-bone hover:bg-white/5" aria-label="Close" @click="closeLightbox"><XMarkIcon class="h-5 w-5" aria-hidden="true" /></button>
          </div>

          <div class="relative flex min-h-0 flex-1 items-center justify-center px-4 md:px-20" @click.self="closeLightbox">
            <img
              v-if="active.type === 'image'"
              :key="active.id"
              :src="getThumbnail(active, 2000)"
              :alt="active.title"
              class="max-h-full max-w-full rounded-lg object-contain transition-[opacity,filter] duration-600"
              :class="activeMediaReady ? 'opacity-100 blur-0' : 'opacity-0 blur-md'"
              @load="activeMediaReady = true"
            >
            <video
              v-else
              :key="active.id"
              :src="active.src"
              :poster="active.poster"
              controls
              autoplay
              playsinline
              class="max-h-full max-w-full rounded-lg"
              @loadeddata="activeMediaReady = true"
            />

            <template v-if="items.length > 1">
              <button class="absolute left-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line-strong text-bone hover:bg-white/5 md:grid" aria-label="Previous" @click="prevItem"><ArrowLeftIcon class="h-5 w-5" aria-hidden="true" /></button>
              <button class="absolute right-3 top-1/2 hidden h-12 w-12 -translate-y-1/2 place-items-center rounded-full border border-line-strong text-bone hover:bg-white/5 md:grid" aria-label="Next" @click="nextItem"><ArrowRightIcon class="h-5 w-5" aria-hidden="true" /></button>
            </template>
          </div>

          <div class="shell flex shrink-0 flex-col gap-2 py-6 md:flex-row md:items-end md:justify-between md:gap-10">
            <div class="max-w-2xl">
              <h2 class="font-display text-2xl text-bone">{{ active.title }}</h2>
              <p v-if="active.description" class="mt-2 text-sm leading-relaxed text-bone-dim">{{ active.description }}</p>
              <p v-if="active.story" class="mt-2 text-sm leading-relaxed text-bone-dim">{{ active.story }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span v-for="tag in active.tags || []" :key="tag" class="chip">{{ tag }}</span>
              <span class="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">{{ formatDate(active.date, { day: 'numeric', month: 'long', year: 'numeric' }) }}</span>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: opacity 0.5s var(--ease-out); }
.fade-enter-from, .fade-leave-to { opacity: 0; }
.lightbox-enter-active, .lightbox-leave-active { transition: opacity 450ms var(--ease-out); }
.lightbox-enter-from, .lightbox-leave-to { opacity: 0; }
</style>
