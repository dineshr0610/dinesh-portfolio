<template>
  <div
    ref="container"
    class="flex h-full flex-col overflow-hidden rounded-card border border-line bg-ink-1"
    @mouseenter="pause"
    @mouseleave="resume"
    @focusin="pause"
    @focusout="resume"
  >
    <!-- Header -->
    <div class="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
      <div class="flex items-center gap-3">
        <span class="eyebrow">Social highlights</span>
        <span v-if="items.length" class="font-mono text-[11px] text-bone-faint">{{ String(currentIndex + 1).padStart(2, '0') }} / {{ String(items.length).padStart(2, '0') }}</span>
      </div>
      <div class="flex gap-2">
        <button
          class="grid h-9 w-9 place-items-center rounded-full border border-line text-bone-dim transition-colors hover:border-line-strong hover:text-bone disabled:opacity-30"
          :disabled="items.length <= 1"
          aria-label="Previous highlight"
          @click="prev"
        ><ArrowLeftIcon class="h-4 w-4" aria-hidden="true" /></button>
        <button
          class="grid h-9 w-9 place-items-center rounded-full border border-line text-bone-dim transition-colors hover:border-line-strong hover:text-bone disabled:opacity-30"
          :disabled="items.length <= 1"
          aria-label="Next highlight"
          @click="next"
        ><ArrowRightIcon class="h-4 w-4" aria-hidden="true" /></button>
      </div>
    </div>

    <div class="relative h-[600px] shrink-0 grow sm:h-[680px]">
      <div v-if="pending" class="absolute inset-0 grid place-items-center text-sm text-bone-faint">Loading highlights…</div>

      <div v-else-if="items.length === 0" class="absolute inset-0 grid place-items-center p-6 text-center text-sm text-bone-faint">
        No social highlights yet.
      </div>

      <TransitionGroup v-else name="slide-carousel" tag="div" class="absolute inset-0">
        <div
          v-for="(item, index) in items"
          v-show="index === currentIndex"
          :key="item.id || index"
          class="absolute inset-0 flex flex-col p-4"
          @touchstart.passive="touchStart"
          @touchend.passive="touchEnd"
        >
          <div class="mb-3 flex w-full flex-wrap items-center gap-x-3 gap-y-2">
            <span class="chip">{{ item.platform }}</span>
            <h4 v-if="item.title" class="line-clamp-1 min-w-0 flex-1 text-sm text-bone">{{ item.title }}</h4>
            <div class="ml-auto flex items-center gap-2">
              <button
                type="button"
                class="rounded-full border border-line px-3 py-1.5 text-xs text-bone-dim transition-colors hover:border-line-strong hover:text-bone"
                @click="openReader(item)"
              >Read full post</button>
              <a
                v-if="item.post_url"
                :href="item.post_url"
                target="_blank"
                rel="noopener noreferrer"
                class="rounded-full border border-line px-3 py-1.5 text-xs text-bone-dim transition-colors hover:border-line-strong hover:text-bone"
              >Open on {{ item.platform || 'site' }} ↗</a>
            </div>
          </div>
          <!-- embed_html is sanitized on the server (iframes from allowlisted hosts only).
               The post scrolls inside its frame, so the whole text and media are reachable. -->
          <div class="social-embed-container relative mx-auto min-h-0 w-full max-w-[640px] flex-1 overflow-hidden rounded-xl bg-white" v-html="item.embed_html" />
        </div>
      </TransitionGroup>
    </div>

    <!-- Progress -->
    <div v-if="items.length > 1" class="h-px bg-line">
      <div class="h-full bg-ion transition-[width] duration-600 ease-out-expo" :style="{ width: `${((currentIndex + 1) / items.length) * 100}%` }" />
    </div>

    <!-- Full-post reader -->
    <Teleport to="body">
      <div
        v-if="reader"
        class="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6"
        role="dialog"
        aria-modal="true"
        :aria-label="reader.title || 'Social post'"
        @click.self="closeReader"
      >
        <div class="flex h-full max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden rounded-card border border-line bg-ink-1">
          <div class="flex items-center gap-3 border-b border-line px-4 py-3">
            <span class="chip">{{ reader.platform }}</span>
            <span class="line-clamp-1 min-w-0 flex-1 text-sm text-bone">{{ reader.title }}</span>
            <a
              v-if="reader.post_url"
              :href="reader.post_url"
              target="_blank"
              rel="noopener noreferrer"
              class="hidden rounded-full border border-line px-3 py-1.5 text-xs text-bone-dim hover:text-bone sm:inline-block"
            >Open on {{ reader.platform || 'site' }} ↗</a>
            <button
              ref="closeBtn"
              type="button"
              class="grid h-9 w-9 place-items-center rounded-full border border-line text-bone-dim hover:text-bone"
              aria-label="Close"
              @click="closeReader"
            ><XMarkIcon class="h-4 w-4" aria-hidden="true" /></button>
          </div>
          <div class="social-embed-container min-h-0 flex-1 bg-white" v-html="reader.embed_html" />
          <a
            v-if="reader.post_url"
            :href="reader.post_url"
            target="_blank"
            rel="noopener noreferrer"
            class="border-t border-line px-4 py-3 text-center text-xs text-bone-dim hover:text-bone sm:hidden"
          >Open on {{ reader.platform || 'site' }} ↗</a>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeftIcon, ArrowRightIcon, XMarkIcon } from '@heroicons/vue/24/outline'
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'

type Highlight = { id: string; platform: string; title: string | null; embed_html: string; post_url?: string | null }

const { data: itemsData, pending } = await useFetch<Highlight[]>('/api/social-highlights')
const items = computed(() => itemsData.value || [])

const currentIndex = ref(0)
const timer = ref<ReturnType<typeof setInterval> | null>(null)
const container = ref<HTMLElement | null>(null)
const touchStartX = ref(0)
const reader = ref<Highlight | null>(null)
const closeBtn = ref<HTMLButtonElement | null>(null)

function next() {
  if (items.value.length <= 1) return
  currentIndex.value = (currentIndex.value + 1) % items.value.length
}

function prev() {
  if (items.value.length <= 1) return
  currentIndex.value = currentIndex.value === 0 ? items.value.length - 1 : currentIndex.value - 1
}

function startAutoSlide() {
  if (items.value.length <= 1 || reader.value) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  stopAutoSlide()
  // Long posts need reading time; the carousel also pauses on hover/focus.
  timer.value = setInterval(next, 12000)
}

function stopAutoSlide() {
  if (timer.value) { clearInterval(timer.value); timer.value = null }
}

function pause() { stopAutoSlide() }
function resume() { startAutoSlide() }

function touchStart(e: TouchEvent) {
  const touch = e.changedTouches?.[0]
  if (!touch) return
  touchStartX.value = touch.screenX
  pause()
}

function touchEnd(e: TouchEvent) {
  const touch = e.changedTouches?.[0]
  if (!touch) return
  const delta = touch.screenX - touchStartX.value
  if (Math.abs(delta) >= 50) {
    delta < 0 ? next() : prev()
  }
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && reader.value) closeReader()
}

async function openReader(item: Highlight) {
  stopAutoSlide()
  reader.value = item
  document.documentElement.style.overflow = 'hidden'
  await nextTick()
  closeBtn.value?.focus()
}

function closeReader() {
  reader.value = null
  document.documentElement.style.overflow = ''
}

onMounted(() => {
  startAutoSlide()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => {
  stopAutoSlide()
  window.removeEventListener('keydown', onKey)
  if (reader.value) closeReader()
})
</script>

<style>
.social-embed-container iframe {
  display: block;
  width: 100% !important;
  height: 100% !important;
  border: 0;
}

.slide-carousel-enter-active,
.slide-carousel-leave-active {
  transition: opacity 0.5s var(--ease-out);
}
.slide-carousel-enter-from,
.slide-carousel-leave-to {
  opacity: 0;
}
</style>
