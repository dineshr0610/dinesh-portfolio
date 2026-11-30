<script setup lang="ts">
/**
 * Contextual cursor label. Any element with `data-cursor="View"` shows a small pill
 * that trails the (still visible) native cursor. Desktop fine-pointer only.
 * One delegated listener set for the whole app; nothing runs on touch devices.
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'

const label = ref('')
const active = ref(false)
const enabled = ref(false)
const el = ref<HTMLElement | null>(null)
let off: (() => void) | null = null

onMounted(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
  enabled.value = true
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const pos = { x: -100, y: -100, tx: -100, ty: -100 }
  let raf = 0

  const tick = () => {
    pos.x += (pos.tx - pos.x) * (reduced ? 1 : 0.22)
    pos.y += (pos.ty - pos.y) * (reduced ? 1 : 0.22)
    if (el.value) el.value.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`
    raf = active.value && (Math.abs(pos.tx - pos.x) > 0.1 || Math.abs(pos.ty - pos.y) > 0.1)
      ? requestAnimationFrame(tick)
      : 0
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick) }

  const onMove = (e: PointerEvent) => {
    pos.tx = e.clientX + 18
    pos.ty = e.clientY + 18
    if (!active.value) { pos.x = pos.tx; pos.y = pos.ty }
    if (active.value) kick()
  }
  const onOver = (e: PointerEvent) => {
    const target = (e.target as Element | null)?.closest<HTMLElement>('[data-cursor]')
    if (target) {
      label.value = target.dataset.cursor || ''
      active.value = true
      kick()
    } else {
      active.value = false
    }
  }
  const onLeave = () => { active.value = false }

  window.addEventListener('pointermove', onMove, { passive: true })
  document.addEventListener('pointerover', onOver, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  off = () => {
    cancelAnimationFrame(raf)
    window.removeEventListener('pointermove', onMove)
    document.removeEventListener('pointerover', onOver)
    document.documentElement.removeEventListener('pointerleave', onLeave)
  }
})

onBeforeUnmount(() => off?.())
</script>

<template>
  <div v-if="enabled" ref="el" class="pointer-events-none fixed left-0 top-0 z-toast" aria-hidden="true">
    <span
      class="block rounded-full bg-bone px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-ink-0 shadow-float transition-[opacity,transform] duration-250 ease-out-expo"
      :class="active ? 'scale-100 opacity-100' : 'scale-75 opacity-0'"
    >{{ label }}</span>
  </div>
</template>
