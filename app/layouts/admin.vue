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
  { label: 'Content', links: [
    { to: '/admin/profile', label: 'Profile & site text' },
    { to: '/admin/projects', label: 'Projects' },
    { to: '/admin/achievements', label: 'Achievements' },
    { to: '/admin/timeline', label: 'Timeline' },
    { to: '/admin/gallery', label: 'Gallery' },
    { to: '/admin/social-highlights', label: 'Social highlights' },
  ] },
  { label: 'Media', links: [
    { to: '/admin/media', label: 'Media library', exact: true },
    { to: '/admin/media/accounts', label: 'Cloudinary accounts' },
  ] },
  { label: 'AI', links: [
    { to: '/admin/ai-knowledge', label: 'AI knowledge' },
    { to: '/admin/questions', label: 'Visitor questions' },
    { to: '/admin/ai/reindex', label: 'Reindex knowledge' },
  ] },
]

const supabase = useSupabaseClient()
async function signOut() {
  await supabase.auth.signOut()
  await navigateTo('/admin/login')
}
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
            <NuxtLink v-for="l in g.links" :key="l.to" :to="l.to" class="nav" :active-class="l.exact ? '' : 'active-nav'" :exact-active-class="'active-nav'">{{ l.label }}</NuxtLink>
          </div>
        </nav>
      </div>
      <div class="mt-auto flex items-center justify-between border-t border-line px-6 py-5">
        <NuxtLink to="/" class="text-sm text-bone-dim hover:text-bone">← View site</NuxtLink>
        <button type="button" class="text-sm text-bone-faint hover:text-bone" @click="signOut">Sign out</button>
      </div>
    </aside>

    <!-- Main content -->
    <main class="admin-console mt-14 min-w-0 flex-1 p-4 transition-all duration-300 md:ml-64 md:mt-0 md:p-10">
      <slot />
    </main>
  </div>
</template>

<style>
/* ==========================================================================
   Admin console theme (visual only)
   Re-skins the utility classes the admin pages already use. No template or
   logic in pages/admin/** is touched. Everything is prefixed with
   .admin-console so it never leaks into the public site.
   ========================================================================== */
.admin-console { --c-ink: #16181F; --c-muted: #6B6A66; --c-line: #E2DED6; --c-card: #FFFFFF; }

.admin-console h1, .admin-console h2, .admin-console h3 {
  font-family: 'Clash Display', Inter, sans-serif;
  font-weight: 500;
  letter-spacing: -0.01em;
  color: var(--c-ink);
}

/* Surfaces */
.admin-console .bg-white { background: var(--c-card); }
.admin-console .bg-white.shadow, .admin-console .bg-white.shadow-sm,
.admin-console .bg-white.shadow-md, .admin-console .bg-white.shadow-lg {
  box-shadow: 0 1px 0 rgba(22, 24, 31, 0.04), 0 8px 24px -16px rgba(22, 24, 31, 0.18);
  border: 1px solid var(--c-line);
}
.admin-console .rounded-lg.bg-white, .admin-console .rounded-xl.bg-white { border-radius: 16px; }
.admin-console .bg-gray-50, .admin-console .bg-slate-50 { background: #F8F7F4; }
.admin-console .bg-gray-100, .admin-console .bg-slate-100 { background: #EFECE6; }
.admin-console .border-gray-200, .admin-console .border-slate-200, .admin-console .border-gray-300 { border-color: var(--c-line); }

/* Text */
.admin-console .text-gray-900 { color: var(--c-ink); }
.admin-console .text-gray-700, .admin-console .text-slate-700 { color: #34363D; }
.admin-console .text-gray-500, .admin-console .text-slate-500, .admin-console .text-gray-600, .admin-console .text-slate-600 { color: var(--c-muted); }
.admin-console .text-indigo-600, .admin-console .text-blue-600 { color: var(--ion-deep); }

/* Primary actions → ink pill */
.admin-console .bg-indigo-600 {
  background: var(--ink-0);
  color: var(--bone);
  border-radius: 999px;
  transition: background-color 0.2s ease, transform 0.15s ease;
}
.admin-console .bg-indigo-600:hover, .admin-console .hover\:bg-indigo-700:hover { background: var(--ion-deep); }
.admin-console .bg-indigo-600:active { transform: scale(0.98); }

/* Form fields */
.admin-console input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),
.admin-console select,
.admin-console textarea {
  background: #FFFFFF;
  border: 1px solid var(--c-line);
  border-radius: 12px;
  color: var(--c-ink);
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}
.admin-console input:focus, .admin-console select:focus, .admin-console textarea:focus {
  outline: none;
  border-color: var(--ion-deep);
  box-shadow: 0 0 0 3px rgba(91, 95, 239, 0.15);
}
.admin-console input[type="checkbox"], .admin-console input[type="radio"] { accent-color: var(--ion-deep); }
.admin-console label { color: #34363D; }

/* Tables */
.admin-console table { border-collapse: separate; border-spacing: 0; width: 100%; }
.admin-console thead th {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 11px;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--c-muted);
  background: #F8F7F4;
  border-bottom: 1px solid var(--c-line);
}
.admin-console tbody tr { transition: background-color 0.15s ease; }
.admin-console tbody tr:hover { background: #FAF9F6; }
.admin-console tbody td { border-bottom: 1px solid #EFECE6; }
</style>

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
