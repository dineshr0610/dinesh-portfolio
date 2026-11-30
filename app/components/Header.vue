<script setup lang="ts">
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import ProfileImage from '~/components/ProfileImage.vue'

const links = [
  { to: '/projects', label: 'Work' },
  { to: '/about', label: 'About' },
  { to: '/achievements', label: 'Recognition' },
  { to: '/timeline', label: 'Journey' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/ask', label: 'Chitti' },
]

const route = useRoute()
const mobileOpen = ref(false)
const scrolled = ref(false)
const hidden = ref(false)
let lastY = 0

function onScroll() {
  const y = window.scrollY
  scrolled.value = y > 12
  // hide on scroll down, reveal on scroll up (never while the menu is open)
  hidden.value = !mobileOpen.value && y > 320 && y > lastY + 4
  if (y < lastY - 4 || y < 320) hidden.value = false
  lastY = y
}

function react(type: 'resume' | 'contact' | 'idle') {
  if (typeof window === 'undefined' || window.innerWidth < 768) return
  window.dispatchEvent(new CustomEvent('ai:react', { detail: type }))
}

watch(() => route.fullPath, () => { mobileOpen.value = false })
watch(mobileOpen, (open) => {
  if (import.meta.client) document.documentElement.style.overflow = open ? 'hidden' : ''
})

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') mobileOpen.value = false
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('keydown', onKey)
  onScroll()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('keydown', onKey)
  document.documentElement.style.overflow = ''
})

function isActive(to: string) {
  return route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <header
    class="vt-header fixed inset-x-0 top-0 z-header transition-[transform,background-color,border-color] duration-600 ease-out-expo"
    :class="[
      hidden ? '-translate-y-full' : 'translate-y-0',
      scrolled || mobileOpen ? 'border-b border-line bg-ink-0/75 backdrop-blur-xl' : 'border-b border-transparent',
    ]"
    @mouseleave="react('idle')"
  >
    <div class="shell flex h-[var(--header-h)] items-center justify-between gap-6">
      <!-- Wordmark -->
      <NuxtLink to="/" class="group flex items-center gap-3" aria-label="Dinesh R, home">
        <span class="font-display text-[1.15rem] font-medium tracking-[-0.01em] text-bone">Dinesh R</span>
        <span class="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-bone-faint transition-colors group-hover:text-bone-dim sm:inline">/ Portfolio</span>
      </NuxtLink>

      <!-- Desktop nav -->
      <nav class="hidden items-center gap-1 lg:flex" aria-label="Primary">
        <NuxtLink
          v-for="l in links"
          :key="l.to"
          :to="l.to"
          class="nav-link"
          :class="{ 'is-active': isActive(l.to) }"
          :aria-current="isActive(l.to) ? 'page' : undefined"
        >{{ l.label }}</NuxtLink>
      </nav>

      <div class="flex items-center gap-3">
        <NuxtLink
          to="/contact"
          class="hidden h-10 items-center gap-2 rounded-full border border-line-strong py-1 pl-1 pr-4 text-sm text-bone transition-colors duration-250 hover:border-bone/40 hover:bg-white/[0.04] md:inline-flex"
          @mouseenter="react('contact')"
        >
          <ProfileImage class="h-8 w-8" sizes="64px" />
          Let’s talk
        </NuxtLink>

        <button
          type="button"
          class="relative grid h-10 w-10 place-items-center rounded-full border border-line-strong lg:hidden"
          :aria-expanded="mobileOpen"
          aria-controls="mobile-nav"
          :aria-label="mobileOpen ? 'Close menu' : 'Open menu'"
          @click="mobileOpen = !mobileOpen"
        >
          <span class="burger" :class="{ open: mobileOpen }" aria-hidden="true"><span /><span /></span>
        </button>
      </div>
    </div>

    <!-- Mobile menu -->
    <Transition name="menu">
      <nav
        v-if="mobileOpen"
        id="mobile-nav"
        class="fixed inset-x-0 top-[var(--header-h)] h-[calc(100dvh-var(--header-h))] overflow-y-auto bg-ink-0 lg:hidden"
        aria-label="Mobile"
      >
        <div class="shell flex min-h-full flex-col justify-between pb-10 pt-8">
          <ul>
            <li v-for="(l, i) in [{ to: '/', label: 'Home' }, ...links, { to: '/contact', label: 'Contact' }]" :key="l.to" class="menu-item" :style="{ '--i': i }">
              <NuxtLink
                :to="l.to"
                class="flex items-baseline justify-between border-b border-line py-4 font-display text-[2rem] leading-none text-bone"
                :class="{ 'text-ion': l.to === '/' ? route.path === '/' : isActive(l.to) }"
              >
                {{ l.label }}
                <span class="font-mono text-xs text-bone-faint">{{ String(i + 1).padStart(2, '0') }}</span>
              </NuxtLink>
            </li>
          </ul>
          <div class="mt-10 flex items-center gap-4">
            <ProfileImage class="h-12 w-12" />
            <div class="flex-1">
              <p class="text-sm text-bone">Dinesh R</p>
              <p class="font-mono text-[11px] uppercase tracking-[0.12em] text-bone-faint">Frontend · Applied AI</p>
            </div>
            <a href="/Dinesh_Resume.pdf" target="_blank" rel="noopener" class="btn-ghost h-10 px-4">Résumé</a>
          </div>
        </div>
      </nav>
    </Transition>
  </header>
</template>

<style scoped>
.nav-link {
  @apply relative rounded-full px-3.5 py-2 text-sm text-bone-dim transition-colors duration-250 hover:text-bone;
}
.nav-link::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 2px;
  width: 4px;
  height: 4px;
  border-radius: 999px;
  background: var(--ion);
  transform: translateX(-50%) scale(0);
  transition: transform var(--dur-base) var(--ease-out);
}
.nav-link.is-active { @apply text-bone; }
.nav-link.is-active::after { transform: translateX(-50%) scale(1); }

.burger { position: relative; width: 16px; height: 10px; }
.burger span {
  position: absolute; left: 0; right: 0; height: 1.5px; background: var(--bone); border-radius: 2px;
  transition: transform var(--dur-base) var(--ease-out), top var(--dur-base) var(--ease-out);
}
.burger span:first-child { top: 1px; }
.burger span:last-child { top: 7.5px; }
.burger.open span:first-child { top: 4.25px; transform: rotate(45deg); }
.burger.open span:last-child { top: 4.25px; transform: rotate(-45deg); }

.menu-enter-active, .menu-leave-active { transition: opacity 400ms var(--ease-out); }
.menu-enter-from, .menu-leave-to { opacity: 0; }
.menu-enter-active .menu-item {
  transition: transform 700ms var(--ease-out), opacity 700ms var(--ease-out);
  transition-delay: calc(var(--i) * 45ms + 60ms);
}
.menu-enter-from .menu-item { opacity: 0; transform: translateY(18px); }
</style>
