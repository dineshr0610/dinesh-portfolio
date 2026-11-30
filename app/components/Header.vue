<template>
<header
  class="h-[60px] md:h-[72px] flex items-center border-b border-white/[0.06] bg-[#0b0f1a]/80 backdrop-blur-xl sticky top-0 z-50 shadow-sm shadow-black/20 transition-all"
  @mouseleave="react('idle')"
>
  <div class="w-full max-w-7xl mx-auto flex items-center justify-between px-4 md:px-6 lg:px-8">
    <!-- Brand -->
    <div class="flex-1 flex items-center">
      <NuxtLink to="/" class="text-xl font-bold font-display tracking-tight text-slate-100 hover:text-white transition-colors duration-200">
        Dinesh R
      </NuxtLink>
    </div>

    <!-- Desktop nav -->
    <nav class="hidden md:flex items-center justify-center gap-1.5 flex-1">
      <NuxtLink to="/" class="nav-link">Home</NuxtLink>
      <NuxtLink to="/about" class="nav-link">About</NuxtLink>
      <NuxtLink to="/achievements" class="nav-link">Achievements</NuxtLink>
      <NuxtLink to="/timeline" class="nav-link">Timeline</NuxtLink>
      <NuxtLink to="/gallery" class="nav-link">Gallery</NuxtLink>
      <NuxtLink
        to="/contact"
        class="nav-link"
        @mouseenter="react('contact')"
      >
        Contact
      </NuxtLink>
    </nav>


    <!-- Desktop actions -->
    <div class="hidden md:flex items-center justify-end gap-3 flex-1 relative">
      <button
        ref="avatarBtn"
        @mouseenter="react('resume')"
        @click="toggleMenu"
        :aria-expanded="menuOpen"
        aria-label="Profile menu"
        class="flex items-center gap-2 p-1.5 rounded-xl hover:bg-white/[0.06] transition-colors duration-200"
      >
        <ProfileImage class="w-9 h-9 rounded-full ring-1 ring-white/[0.10]" />
        <span class="hidden lg:inline text-sm font-medium text-slate-300">Dinesh</span>
      </button>

      <!-- Profile popover -->
      <transition name="fade">
        <div
          v-if="menuOpen"
          ref="menu"
          :style="popoverStyle"
          class="fixed w-72 bg-[#0b0f1a]/90 backdrop-blur-xl rounded-2xl shadow-[0_30px_90px_rgba(0,0,0,0.55)] ring-1 ring-white/[0.06] p-5 z-[9999]"
        >
          <div class="flex items-start gap-4">
            <ProfileImage class="w-14 h-14 rounded-full ring-2 ring-white/[0.10]" />
            <div class="flex-1 text-slate-300">
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-sm font-semibold text-slate-100">Dinesh R</div>
                  <div class="text-xs text-slate-400">Frontend · Full-Stack · AI</div>
                </div>
                <button
                  @click="menuOpen = false"
                  class="p-1 rounded-lg hover:bg-white/[0.06] hover:text-slate-100 transition-colors text-slate-400"
                  aria-label="Close menu"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                  </svg>
                </button>
              </div>

              <p class="mt-2 text-xs text-slate-400 leading-relaxed">
                I build responsive web apps and experiment with applied AI.
              </p>

              <div class="mt-4 flex gap-2">
                <a
                  ref="resumeLink"
                  href="/Dinesh_Resume.pdf"
                  target="_blank"
                  class="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-lg text-sm font-semibold text-center transition-colors duration-200"
                >
                  View Resume
                </a>
                <NuxtLink
                  to="/contact"
                  class="px-3 py-2 border border-white/[0.10] rounded-lg text-sm font-medium text-slate-300 hover:bg-white/[0.06] hover:text-slate-100 transition-colors duration-200"
                  @click="menuOpen = false"
                >
                  Contact
                </NuxtLink>
              </div>
            </div>
          </div>
        </div>
      </transition>
    </div>

    <!-- Mobile hamburger -->
    <div class="flex-1 flex justify-end md:hidden">
      <button
        type="button"
        class="p-2 -mr-2 rounded-xl hover:bg-white/[0.06] text-slate-300 transition-colors duration-200"
        @click="toggleMobile"
        :aria-expanded="mobileOpen"
        aria-controls="mobile-nav-menu"
        aria-label="Toggle navigation"
      >
        <svg v-if="!mobileOpen" class="w-6 h-6" fill="none" stroke="currentColor">
          <path stroke-width="2" stroke-linecap="round" d="M4 8h16M4 16h16" />
        </svg>
        <svg v-else class="w-6 h-6" fill="none" stroke="currentColor">
          <path stroke-width="2" stroke-linecap="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  </div>

  <!-- Mobile Menu -->
  <transition name="slide">
    <nav
      id="mobile-nav-menu"
      v-if="mobileOpen"
      class="md:hidden absolute top-full left-0 w-full bg-[#0b0f1a]/95 border-b border-white/[0.06] backdrop-blur-xl px-4 py-4 shadow-lg shadow-black/20"
    >
      <ul class="flex flex-col gap-1 text-sm">
        <NuxtLink @click="closeMobile" to="/" class="mobile-item">Home</NuxtLink>
        <NuxtLink @click="closeMobile" to="/about" class="mobile-item">About</NuxtLink>
        <NuxtLink @click="closeMobile" to="/achievements" class="mobile-item">Achievements</NuxtLink>
        <NuxtLink @click="closeMobile" to="/timeline" class="mobile-item">Timeline</NuxtLink>
        <NuxtLink @click="closeMobile" to="/gallery" class="mobile-item">Gallery</NuxtLink>
        <NuxtLink @click="closeMobile" to="/contact" class="mobile-item">Contact</NuxtLink>

        <div class="border-t border-white/[0.06] my-3"></div>

        <div class="flex items-center gap-4 px-3 py-2">
          <ProfileImage class="w-11 h-11 rounded-full ring-1 ring-white/[0.10]" />
          <div>
            <div class="text-sm font-semibold text-slate-100">Dinesh R</div>
            <div class="text-xs font-medium text-slate-500">Frontend · AI</div>
          </div>
          <a
            href="/Dinesh_Resume.pdf"
            target="_blank"
            class="ml-auto px-4 py-2 bg-indigo-600/10 text-indigo-300 hover:bg-indigo-600/20 rounded-lg text-sm font-semibold transition-colors duration-200"
          >
            Resume
          </a>
        </div>
      </ul>
    </nav>
  </transition>
</header>
</template>

<script setup lang="ts">
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import ProfileImage from '~/components/ProfileImage.vue'

const mobileOpen = ref(false)
const menuOpen = ref(false)
const menu = ref<HTMLElement | null>(null)
const avatarBtn = ref<HTMLElement | null>(null)
const resumeLink = ref<HTMLAnchorElement | null>(null)
const popoverStyle = ref<Record<string, string>>({})

function react(type: 'resume' | 'contact' | 'idle') {
  if (typeof window === 'undefined' || window.innerWidth < 768) return
  window.dispatchEvent(new CustomEvent('ai:react', { detail: type }))
}

function computePopoverPosition() {
  const rect = avatarBtn.value?.getBoundingClientRect()
  if (!rect) return
  popoverStyle.value = {
    top: `${rect.bottom + 8}px`,
    right: `${window.innerWidth - rect.right}px`
  }
}

function toggleMenu() {
  menuOpen.value = !menuOpen.value
  if (menuOpen.value) {
    computePopoverPosition()
    nextTick(() => resumeLink.value?.focus())
  }
}

function toggleMobile() {
  mobileOpen.value = !mobileOpen.value
  if (mobileOpen.value) menuOpen.value = false
}

function closeMobile() {
  mobileOpen.value = false
}

function onDocClick(e: MouseEvent) {
  if (!menuOpen.value) return
  if (menu.value?.contains(e.target as Node)) return
  if (avatarBtn.value?.contains(e.target as Node)) return
  menuOpen.value = false
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})
</script>

<style scoped>
.nav-link {
  @apply px-3.5 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-slate-100 hover:bg-white/[0.04] transition-all duration-200 border border-transparent;
}

.nav-link.router-link-active,
.nav-link.router-link-exact-active {
  @apply text-slate-100 bg-indigo-500/[0.08] border-indigo-500/10 font-medium shadow-sm;
}

.mobile-item {
  @apply block px-4 py-3 rounded-xl text-slate-400 hover:bg-white/[0.04] hover:text-slate-100 transition-colors duration-200 font-medium;
}

.mobile-item.router-link-active,
.mobile-item.router-link-exact-active {
  @apply bg-indigo-500/[0.08] text-slate-100 font-semibold;
}

@media (prefers-reduced-motion: reduce) {
  .nav-link, .mobile-item, .transition-all, .transition-colors {
    transition: none !important;
  }
}

.fade-enter-active, .fade-leave-active { transition: opacity .15s ease-out, transform .15s ease-out; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: scale(0.96) translateY(-4px); }
.slide-enter-active { animation: slideDown .2s cubic-bezier(0.16, 1, 0.3, 1) forwards }
.slide-leave-active { animation: slideUp .15s ease-in forwards }
@keyframes slideDown { from { opacity:0; transform:translateY(-8px) } to { opacity:1; transform:translateY(0) } }
@keyframes slideUp { from { opacity:1; transform:translateY(0) } to { opacity:0; transform:translateY(-8px) } }
</style>
