<!-- app/layouts/admin.vue: visual shell only; auth lives in middleware/admin.ts (unchanged) -->
<script setup>
import { ref } from 'vue'
import { Bars3Icon, XMarkIcon } from '@heroicons/vue/24/solid'

const isSidebarOpen = ref(false)
const route = useRoute()

// Close sidebar on route change (mobile)
watch(() => route.path, () => {
  isSidebarOpen.value = false
})

const groups = [
  { label: 'AI', links: [
    { to: '/admin/ai/reindex', label: 'Reindex knowledge' },
    { to: '/admin/ai-knowledge', label: 'AI knowledge' },
    { to: '/admin/questions', label: 'Visitor questions' },
  ] },
  { label: 'Content', links: [
    { to: '/admin/projects', label: 'Projects' },
    { to: '/admin/achievements', label: 'Achievements' },
    { to: '/admin/timeline', label: 'Timeline' },
    { to: '/admin/gallery', label: 'Gallery' },
    { to: '/admin/social-highlights', label: 'Social highlights' },
  ] },
]
</script>

<template>
  <div class="relative flex min-h-screen bg-[#F4F2EE] text-[#16181F]">
    <!-- Mobile bar -->
    <div class="fixed top-0 z-20 flex w-full items-center justify-between border-b border-black/10 bg-ink-0 px-4 py-3 text-bone md:hidden">
      <NuxtLink to="/admin" class="font-display text-lg">Console</NuxtLink>
      <button class="rounded-md p-1 text-bone-dim hover:text-bone" aria-label="Toggle sidebar" @click="isSidebarOpen = !isSidebarOpen">
        <Bars3Icon v-if="!isSidebarOpen" class="h-6 w-6" />
        <XMarkIcon v-else class="h-6 w-6" />
      </button>
    </div>

    <!-- Mobile overlay -->
    <div v-if="isSidebarOpen" class="fixed inset-0 z-20 bg-black/50 backdrop-blur-sm md:hidden" @click="isSidebarOpen = false" />

    <!-- Sidebar -->
    <aside
      class="fixed z-30 flex h-full w-64 flex-col overflow-y-auto bg-ink-0 text-bone transition-transform duration-300 ease-out-expo md:translate-x-0"
      :class="isSidebarOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full'"
    >
      <div class="px-6 pb-6 pt-7">
        <NuxtLink to="/admin" class="hidden md:block">
          <span class="font-display text-xl">Dinesh R</span>
          <span class="mt-1 block font-mono text-[11px] uppercase tracking-[0.14em] text-bone-faint">Content console</span>
        </NuxtLink>

        <nav class="mt-16 space-y-8 md:mt-10">
          <div v-for="g in groups" :key="g.label">
            <p class="mb-2 px-3 font-mono text-[10px] uppercase tracking-[0.16em] text-bone-faint">{{ g.label }}</p>
            <NuxtLink v-for="l in g.links" :key="l.to" :to="l.to" class="nav" active-class="active-nav">{{ l.label }}</NuxtLink>
          </div>
        </nav>
      </div>
      <div class="mt-auto border-t border-line px-6 py-5">
        <NuxtLink to="/" class="text-sm text-bone-dim hover:text-bone">← View site</NuxtLink>
      </div>
    </aside>

    <!-- Main content -->
    <main class="mt-14 flex-1 p-4 transition-all duration-300 md:ml-64 md:mt-0 md:p-10">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.nav {
  display: flex;
  align-items: center;
  padding: 9px 12px;
  border-radius: 10px;
  color: var(--bone-dim);
  font-size: 0.9rem;
  transition: background-color 0.2s ease, color 0.2s ease;
  text-decoration: none;
}
.nav:hover {
  background: rgba(236, 232, 225, 0.05);
  color: var(--bone);
}
.active-nav {
  background: rgba(142, 148, 255, 0.12);
  color: var(--bone);
  box-shadow: inset 2px 0 0 var(--ion);
}
</style>
