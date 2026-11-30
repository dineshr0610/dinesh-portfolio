<script setup lang="ts">
/**
 * Masked word-by-word reveal for headlines.
 * Text stays real, selectable and readable by screen readers. Only the visual transform is animated.
 *
 * Segments let you mix styles inside one headline:
 *   <SplitWords :segments="[{ text: 'Interfaces that' }, { text: 'think.', class: 'serif-em text-ion' }]" />
 *
 * `intro` = animate on mount (above-the-fold hero). Otherwise animates when scrolled into view.
 */
import { onBeforeUnmount, onMounted, ref, computed } from 'vue'
import { prefersReducedMotion, MOTION } from '~/plugins/motion'

type Segment = { text: string; class?: string; br?: boolean }

const props = withDefaults(defineProps<{
  text?: string
  segments?: Segment[]
  tag?: string
  intro?: boolean
  delay?: number
  stagger?: number
}>(), {
  tag: 'h2',
  intro: false,
  delay: 0,
  stagger: 0.06,
})

const root = ref<HTMLElement | null>(null)
let io: IntersectionObserver | null = null
let tween: { kill: () => void } | null = null

const words = computed(() => {
  const segs: Segment[] = props.segments ?? [{ text: props.text ?? '' }]
  const out: Array<{ w: string; cls?: string; br?: boolean }> = []
  for (const s of segs) {
    const parts = s.text.split(/\s+/).filter(Boolean)
    parts.forEach((w, i) => out.push({ w, cls: s.class, br: s.br && i === parts.length - 1 }))
  }
  return out
})

async function play() {
  if (!root.value) return
  const { default: gsap } = await import('gsap')
  const targets = root.value.querySelectorAll('.sw-word')
  tween = gsap.fromTo(targets,
    { yPercent: 110, y: 0 },
    {
      yPercent: 0, y: 0, duration: MOTION.slow, ease: MOTION.ease, stagger: props.stagger, delay: props.delay,
      clearProps: 'transform',
    },
  )
}

onMounted(async () => {
  const el = root.value
  if (!el) return
  if (prefersReducedMotion()) {
    el.classList.remove('sw-intro')
    return
  }
  if (props.intro) {
    await play()
    el.classList.remove('sw-intro')
    return
  }
  const rect = el.getBoundingClientRect()
  if (rect.top < window.innerHeight * 0.92) return // already visible: never hide it
  const { default: gsap } = await import('gsap')
  gsap.set(el.querySelectorAll('.sw-word'), { yPercent: 110, y: 0 })
  io = new IntersectionObserver(([entry]) => {
    if (!entry?.isIntersecting) return
    io?.disconnect()
    play()
  }, { rootMargin: '0px 0px -10% 0px' })
  io.observe(el)
})

onBeforeUnmount(() => {
  io?.disconnect()
  tween?.kill()
})
</script>

<template>
  <component :is="tag" ref="root" :class="{ 'sw-intro': intro }">
    <template v-for="(item, i) in words" :key="i">
      <span class="sw-mask"><span class="sw-word" :class="item.cls">{{ item.w }}</span></span><br v-if="item.br"><template v-else-if="i < words.length - 1">{{ ' ' }}</template>
    </template>
  </component>
</template>
