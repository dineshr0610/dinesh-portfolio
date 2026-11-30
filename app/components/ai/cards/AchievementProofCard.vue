<template>
  <article class="group bg-ink-2 rounded-card border border-line hover:border-line-strong transition overflow-hidden">
    <div class="relative w-full aspect-[16/9] bg-ink-3">
      <img
        v-if="item.image"
        :src="item.image"
        :alt="item.title"
        class="absolute inset-0 w-full h-full object-cover"
        loading="lazy"
      />
      <div v-else class="absolute inset-0 bg-gradient-to-br from-ink-3 to-ink-2"></div>
      <span class="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded bg-ink-0/80 text-bone border border-line backdrop-blur">
        Achievement
      </span>
    </div>

    <div class="p-4">
      <h4 class="font-bold text-bone text-sm line-clamp-2">{{ item.title }}</h4>
      <p v-if="item.short" class="mt-2 text-xs text-bone-dim line-clamp-2">{{ item.short }}</p>

      <a
        v-if="item.linkUrl"
        :href="item.linkUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="inline-flex items-center mt-4 text-xs font-semibold text-ion hover:text-bone"
      >
        View Certificate
        <span class="ml-1">→</span>
      </a>
      <NuxtLink
        v-else
        :to="item.route || '/achievements'"
        class="inline-flex items-center mt-4 text-xs font-semibold text-ion hover:text-bone"
      >
        View Achievements
        <span class="ml-1">→</span>
      </NuxtLink>
    </div>
  </article>
</template>

<script setup lang="ts">
defineProps<{
  item: {
    id: string | number
    title: string
    image: string | null
    short?: string | null
    linkUrl?: string | null
    route?: string | null
  }
}>()
</script>
