<template>
  <footer
    class="relative mt-10 overflow-hidden border-t border-line"
    @mouseenter="react('contact')"
    @mouseleave="react('idle')"
  >
    <div class="shell grid gap-12 py-16 md:grid-cols-12 md:py-20">
      <div class="md:col-span-5">
        <p class="font-display text-2xl text-bone">Dinesh R</p>
        <p class="mt-3 max-w-xs text-sm leading-relaxed text-bone-dim">
          {{ profile.tagline }}
        </p>
        <a :href="`mailto:${profile.email}`" class="link-u mt-8 inline-block font-display text-lg text-bone">{{ profile.email }}</a>
      </div>

      <nav class="grid grid-cols-2 gap-8 md:col-span-4" aria-label="Footer">
        <div>
          <p class="eyebrow mb-4 text-bone-faint">Explore</p>
          <ul class="space-y-2.5 text-sm">
            <li><NuxtLink to="/projects" class="link-u text-bone-dim hover:text-bone">Work</NuxtLink></li>
            <li><NuxtLink to="/about" class="link-u text-bone-dim hover:text-bone">About</NuxtLink></li>
            <li><NuxtLink to="/achievements" class="link-u text-bone-dim hover:text-bone">Recognition</NuxtLink></li>
            <li><NuxtLink to="/timeline" class="link-u text-bone-dim hover:text-bone">Journey</NuxtLink></li>
            <li><NuxtLink to="/gallery" class="link-u text-bone-dim hover:text-bone">Gallery</NuxtLink></li>
          </ul>
        </div>
        <div>
          <p class="eyebrow mb-4 text-bone-faint">Connect</p>
          <ul class="space-y-2.5 text-sm">
            <li v-if="profile.github_url"><a :href="profile.github_url" target="_blank" rel="noopener" class="link-u text-bone-dim hover:text-bone">GitHub ↗</a></li>
            <li v-if="profile.linkedin_url"><a :href="profile.linkedin_url" target="_blank" rel="noopener" class="link-u text-bone-dim hover:text-bone">LinkedIn ↗</a></li>
            <li v-if="profile.resume_url"><a :href="profile.resume_url" target="_blank" rel="noopener" class="link-u text-bone-dim hover:text-bone">Résumé ↗</a></li>
            <li><NuxtLink to="/ask" class="link-u text-bone-dim hover:text-bone">Ask Chitti</NuxtLink></li>
            <li><NuxtLink to="/contact" class="link-u text-bone-dim hover:text-bone">Contact</NuxtLink></li>
          </ul>
        </div>
      </nav>

      <div class="flex flex-col justify-between gap-6 md:col-span-3 md:items-end md:text-right">
        <p class="font-mono text-[11px] uppercase leading-5 tracking-[0.14em] text-bone-faint">
          Designed &amp; engineered<br>by Dinesh R · {{ year }}
        </p>
        <p class="font-mono text-[11px] uppercase leading-5 tracking-[0.14em] text-bone-faint">
          Nuxt · Three.js · GSAP<br>Supabase · RAG
        </p>
      </div>
    </div>

    <!-- oversized wordmark -->
    <div class="shell overflow-hidden" aria-hidden="true">
      <p class="translate-y-[18%] select-none whitespace-nowrap font-display text-[19vw] font-medium leading-[0.8] tracking-[-0.04em] text-transparent [-webkit-text-stroke:1px_rgba(236,232,225,0.09)] md:text-[17.5vw]">
        Dinesh R
      </p>
    </div>
  </footer>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const year = new Date().getFullYear()
// Editable in Admin → Profile & site text (falls back to the original text)
const site = useSiteContent()
const profile = computed(() => site.value.profile)

function react(type: 'contact' | 'idle') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ai:react', { detail: type }))
  }
}
</script>
