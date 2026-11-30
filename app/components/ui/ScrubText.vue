<script setup lang="ts">
/**
 * Words brighten as the paragraph scrolls through the viewport (GSAP ScrollTrigger, scrubbed).
 * Reading is never blocked: dim words stay legible (≥ 0.22 opacity) and reduced motion shows full text.
 */
import { onBeforeUnmount, onMounted, ref, computed } from 'vue'
import { prefersReducedMotion } from '~/plugins/motion'

const props = withDefaults(defineProps<{ text: string; tag?: string; accent?: string[] }>(), {
  tag: 'p',
  accent: () => [],
})

const root = ref<HTMLElement | null>(null)
let kill: (() => void) | null = null

const words = computed(() => props.text.split(/\s+/).filter(Boolean).map(w => ({
  w,
  accent: props.accent.some(a => w.toLowerCase().replace(/[^a-z]/g, '') === a.toLowerCase()),
})))

onMounted(async () => {
  if (!root.value || prefersReducedMotion()) return
  const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
  gsap.registerPlugin(ScrollTrigger)
  const targets = root.value.querySelectorAll('.st-w')
  const tween = gsap.fromTo(targets, { opacity: 0.22 }, {
    opacity: 1,
    ease: 'none',
    stagger: 0.05,
    scrollTrigger: {
      trigger: root.value,
      start: 'top 82%',
      end: 'bottom 45%',
      scrub: 0.6,
    },
  })
  kill = () => { tween.scrollTrigger?.kill(); tween.kill() }
})

onBeforeUnmount(() => kill?.())
</script>

<template>
  <component :is="tag" ref="root">
    <template v-for="(item, i) in words" :key="i">
      <span class="st-w" :class="item.accent && 'serif-em text-ion'">{{ item.w }}</span>{{ i < words.length - 1 ? ' ' : '' }}
    </template>
  </component>
</template>
