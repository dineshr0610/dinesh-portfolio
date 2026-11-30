<script setup lang="ts">
/**
 * Responsive profile portrait (AVIF → WebP → JPEG) chosen by usePortrait().
 * Fills its container. Size the wrapper, not the image.
 *   <Portrait class="aspect-[4/5] w-64 rounded-card" sizes="256px" />
 */
import { onMounted } from 'vue'

const props = withDefaults(defineProps<{ sizes?: string; eager?: boolean; imgClass?: string }>(), {
  sizes: '(min-width: 1024px) 480px, 80vw',
  eager: false,
  imgClass: '',
})

const { current, resolveForVisitor } = usePortrait()
onMounted(resolveForVisitor)

function set(ext: string) {
  const p = current.value
  if (!p) return ''
  return p.widths.map(w => `${p.base}-${w}.${ext} ${w}w`).join(', ')
}
</script>

<template>
  <div class="relative overflow-hidden bg-ink-2">
    <Transition name="portrait">
      <picture v-if="current" :key="current.id" class="absolute inset-0 block">
        <source type="image/avif" :srcset="set('avif')" :sizes="props.sizes">
        <source type="image/webp" :srcset="set('webp')" :sizes="props.sizes">
        <img
          :src="`${current.base}-${current.widths[0]}.jpg`"
          :srcset="set('jpg')"
          :sizes="props.sizes"
          :alt="current.alt"
          width="960"
          height="1200"
          :loading="props.eager ? 'eager' : 'lazy'"
          :fetchpriority="props.eager ? 'high' : 'auto'"
          decoding="async"
          class="h-full w-full object-cover"
          :class="props.imgClass"
        >
      </picture>
    </Transition>
    <slot />
  </div>
</template>

<style scoped>
.portrait-enter-active, .portrait-leave-active { transition: opacity 700ms var(--ease-out); }
.portrait-enter-from, .portrait-leave-to { opacity: 0; }
</style>
