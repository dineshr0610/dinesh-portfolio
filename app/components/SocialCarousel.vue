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

    <div class="relative min-h-[520px] flex-1">
      <div v-if="pending" class="absolute inset-0 grid place-items-center text-sm text-bone-faint">Loading highlights…</div>

      <div v-else-if="items.length === 0" class="absolute inset-0 grid place-items-center p-6 text-center text-sm text-bone-faint">
        No social highlights yet.
      </div>

      <TransitionGroup v-else name="slide-carousel" tag="div" class="absolute inset-0">
        <div
          v-for="(item, index) in items"
          v-show="index === currentIndex"
          :key="item.id || index"
          class="no-scrollbar absolute inset-0 flex flex-col items-center overflow-y-auto p-4"
          @touchstart.passive="touchStart"
          @touchend.passive="touchEnd"
        >
          <div class="mb-3 flex w-full items-center gap-3">
            <span class="chip">{{ item.platform }}</span>
            <h4 v-if="item.title" class="line-clamp-1 text-sm text-bone">{{ item.title }}</h4>
          </div>
          <!-- embed_html is admin-authored platform embed markup (unchanged behaviour) -->
          <div class="social-embed-container w-full max-w-[640px] overflow-hidden rounded-xl" v-html="item.embed_html" />
        </div>
      </TransitionGroup>
    </div>

    <!-- Progress -->
    <div v-if="items.length > 1" class="h-px bg-line">
      <div class="h-full bg-ion transition-[width] duration-600 ease-out-expo" :style="{ width: `${((currentIndex + 1) / items.length) * 100}%` }" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/vue/24/outline'
import { ref, onMounted, onUnmounted, computed } from 'vue'

const { data: itemsData, pending } = await useFetch('/api/social-highlights')
const items = computed(() => (itemsData.value as any[]) || [])

const currentIndex = ref(0)
const timer = ref<ReturnType<typeof setInterval> | null>(null)
const container = ref<HTMLElement | null>(null)
const touchStartX = ref(0)

function next() {
  if (items.value.length <= 1) return
  currentIndex.value = (currentIndex.value + 1) % items.value.length
}

function prev() {
  if (items.value.length <= 1) return
  currentIndex.value = currentIndex.value === 0 ? items.value.length - 1 : currentIndex.value - 1
}

function startAutoSlide() {
  if (items.value.length <= 1) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  stopAutoSlide()
  timer.value = setInterval(next, 8000)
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
  resume()
}

onMounted(() => { startAutoSlide() })
onUnmounted(() => { stopAutoSlide() })
</script>

<style>
.social-embed-container iframe {
  width: 100% !important;
  border-radius: 0.75rem;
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
