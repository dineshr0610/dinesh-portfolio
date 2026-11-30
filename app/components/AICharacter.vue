<script setup lang="ts">
/**
 * Floating "Ask Chitti" launcher.
 * Listens to the existing `ai:react` window events (dispatched by header/footer/profile)
 * and swaps its hint text, so the assistant feels aware of what you're looking at.
 */
import { ref, computed, onMounted, onUnmounted } from 'vue'

type AIReaction = 'idle' | 'project' | 'resume' | 'contact'
const reaction = ref<AIReaction>('idle')
const route = useRoute()
const visible = ref(false)

const hint = computed(() => ({
  idle: 'Ask Chitti',
  project: 'Ask about this project',
  resume: 'Ask about Dinesh',
  contact: 'Or just ask me',
}[reaction.value]))

const hiddenOnRoute = computed(() => route.path.startsWith('/ask') || route.path.startsWith('/admin'))

function handleReaction(e: Event) {
  reaction.value = (e as CustomEvent<AIReaction>).detail || 'idle'
}
function onScroll() {
  visible.value = window.scrollY > window.innerHeight * 0.6 || route.path !== '/'
}

onMounted(() => {
  window.addEventListener('ai:react', handleReaction)
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})
onUnmounted(() => {
  window.removeEventListener('ai:react', handleReaction)
  window.removeEventListener('scroll', onScroll)
})
watch(() => route.path, () => { if (import.meta.client) onScroll() })
</script>

<template>
  <Transition name="launcher">
    <NuxtLink
      v-if="!hiddenOnRoute && visible"
      to="/ask"
      class="vt-launcher group fixed bottom-5 right-5 z-float flex h-12 items-center gap-3 rounded-full border border-line-strong bg-ink-1/85 pl-2 pr-5 text-sm text-bone shadow-float backdrop-blur-xl transition-[border-color,transform] duration-400 ease-out-expo hover:-translate-y-0.5 hover:border-ion/50 md:bottom-8 md:right-8"
      aria-label="Ask Chitti, the portfolio's AI assistant"
    >
      <span class="relative grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-ion-deep to-ion">
        <span class="h-2.5 w-2.5 rounded-full bg-bone shadow-[0_0_12px_rgba(236,232,225,0.9)] motion-safe:animate-pulse" />
      </span>
      <Transition name="hint" mode="out-in">
        <span :key="hint">{{ hint }}</span>
      </Transition>
    </NuxtLink>
  </Transition>
</template>

<style scoped>
.launcher-enter-active, .launcher-leave-active { transition: opacity 500ms var(--ease-out), transform 500ms var(--ease-out); }
.launcher-enter-from, .launcher-leave-to { opacity: 0; transform: translateY(12px) scale(0.96); }
.hint-enter-active, .hint-leave-active { transition: opacity 220ms ease, transform 220ms var(--ease-out); }
.hint-enter-from { opacity: 0; transform: translateY(6px); }
.hint-leave-to { opacity: 0; transform: translateY(-6px); }
</style>
