<!-- components/ProfileImage.vue: small round avatar backed by the shared portrait system -->
<script setup lang="ts">
import Portrait from '~/components/Portrait.vue'

withDefaults(defineProps<{ sizes?: string }>(), { sizes: '96px' })

function react(type: 'resume' | 'idle') {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('ai:react', { detail: type }))
}
</script>

<template>
  <Portrait
    :sizes="sizes"
    class="inline-block aspect-square shrink-0 overflow-hidden rounded-full"
    img-class="object-top"
    @mouseenter="react('resume')"
    @mouseleave="react('idle')"
  />
</template>
