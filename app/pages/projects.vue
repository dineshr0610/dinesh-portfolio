<script setup lang="ts">
import { computed, onMounted } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import { cld, plain, projectRange, projectAnchor, pad2 } from '~/utils/media'

useHead({ title: 'Work — Dinesh R' })

// Same endpoint and shape as before (previously consumed on /about)
const { data, pending, error } = await useFetch<any[]>('/api/projects')
const projects = computed(() => (data.value || []).filter((p: any) => !p.hidden))

function host(url?: string | null) {
  if (!url) return ''
  try { return new URL(url).host.replace(/^www\./, '') } catch { return '' }
}

// Jump to a deep-linked case study before the View Transition captures the new page,
// so a card → frame morph lands on screen. (Nuxt's own hash scroll runs later.)
const route = useRoute()
onMounted(() => {
  if (!route.hash) return
  const target = document.querySelector(route.hash)
  if (target) target.scrollIntoView({ behavior: 'instant' as ScrollBehavior, block: 'start' })
})

function react(type: 'project' | 'idle') {
  if (import.meta.client) window.dispatchEvent(new CustomEvent('ai:react', { detail: type }))
}
</script>

<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <!-- Intro -->
    <header class="shell pb-20 md:pb-28">
      <p class="eyebrow-index mb-8">Work · {{ pad2(projects.length) }} case studies</p>
      <SplitWords
        tag="h1"
        intro
        class="display max-w-5xl text-display-lg text-balance"
        :segments="[{ text: 'Things I’ve' }, { text: 'shipped,', class: 'serif-em text-ion' }, { text: 'and why they work.' }]"
      />
      <p class="lede mt-10" v-reveal>
        Each project here started as a problem I wanted solved properly: an assistant that answers honestly,
        a music app that actually learns your taste. These are the decisions behind them.
      </p>

      <!-- Index -->
      <nav v-if="projects.length" class="mt-16 border-t border-line" aria-label="Projects index" v-reveal="{ stagger: '[data-r]' }">
        <a
          v-for="(p, i) in projects"
          :key="p.id"
          :href="`#${projectAnchor(p)}`"
          data-r
          class="group grid grid-cols-[3rem_1fr_auto] items-baseline gap-4 border-b border-line py-5 md:grid-cols-[5rem_1fr_14rem_2rem]"
        >
          <span class="font-mono text-xs text-bone-faint">{{ pad2(i + 1) }}</span>
          <span class="font-display text-xl text-bone transition-transform duration-400 ease-out-expo group-hover:translate-x-1.5 md:text-3xl">{{ p.title }}</span>
          <span class="hidden font-mono text-xs text-bone-faint md:block">{{ projectRange(p) }}</span>
          <span class="text-bone-faint transition-colors group-hover:text-ion" aria-hidden="true">↓</span>
        </a>
      </nav>
    </header>

    <div v-if="pending" class="shell py-20 text-bone-faint">Loading case studies…</div>
    <div v-else-if="error" class="shell py-20 text-bone-dim">Projects couldn’t be loaded right now. Please try again shortly.</div>

    <!-- Case studies -->
    <article
      v-for="(p, i) in projects"
      :id="projectAnchor(p)"
      :key="p.id"
      class="scroll-mt-[calc(var(--header-h)+1rem)] border-t border-line py-[var(--section-y)]"
      @mouseenter="react('project')"
      @mouseleave="react('idle')"
    >
      <div class="shell">
        <!-- Title block -->
        <div class="mb-12 grid gap-8 md:mb-16 lg:grid-cols-12">
          <div class="lg:col-span-2">
            <span class="font-display text-[clamp(3rem,7vw,6rem)] font-medium leading-none text-transparent [-webkit-text-stroke:1px_rgba(142,148,255,0.55)]">{{ pad2(i + 1) }}</span>
          </div>
          <div class="lg:col-span-10">
            <div class="mb-6 flex flex-wrap items-center gap-3">
              <span class="chip" :class="p.ongoing && 'border-signal/30 text-signal'">{{ p.ongoing ? '● In progress' : 'Shipped' }}</span>
              <span class="font-mono text-xs text-bone-faint">{{ projectRange(p) }}</span>
            </div>
            <SplitWords tag="h2" class="display text-display-md text-balance" :text="p.title" />
            <p class="lede mt-6">{{ plain(p.short) }}</p>
          </div>
        </div>

        <!-- Product frame -->
        <figure class="group overflow-hidden rounded-panel border border-line-strong bg-ink-1 shadow-float" v-reveal="{ y: 40 }">
          <div class="flex items-center gap-3 border-b border-line px-4 py-3">
            <span class="flex gap-1.5" aria-hidden="true">
              <span class="h-2.5 w-2.5 rounded-full bg-white/10" /><span class="h-2.5 w-2.5 rounded-full bg-white/10" /><span class="h-2.5 w-2.5 rounded-full bg-white/10" />
            </span>
            <span class="mx-auto max-w-[60%] truncate rounded-full bg-white/[0.04] px-4 py-1 font-mono text-[11px] text-bone-faint">
              {{ host(p.demo) || host(p.repo) || 'local build' }}
            </span>
            <span class="w-[42px]" aria-hidden="true" />
          </div>
          <div class="relative aspect-[16/9] overflow-hidden bg-ink-2">
            <img
              v-if="p.image"
              :src="cld(p.image, 1800)"
              :srcset="`${cld(p.image, 900)} 900w, ${cld(p.image, 1400)} 1400w, ${cld(p.image, 2200)} 2200w`"
              sizes="(min-width: 1440px) 1340px, 92vw"
              :alt="`${p.title} interface`"
              :style="{ viewTransitionName: `project-media-${p.id}` }"
              :loading="route.hash === `#${projectAnchor(p)}` ? 'eager' : 'lazy'"
              decoding="async"
              class="h-full w-full object-cover object-top transition-transform duration-[1600ms] ease-out-expo group-hover:scale-[1.015]"
            >
            <div v-else class="grid h-full place-items-center font-mono text-xs text-bone-faint">No preview yet</div>
          </div>
        </figure>

        <!-- Body -->
        <div class="mt-14 grid gap-12 lg:grid-cols-12">
          <div class="lg:col-span-7 lg:col-start-3">
            <h3 class="eyebrow mb-5">The build</h3>
            <div v-if="p.long" class="rich text-[1.0625rem]" v-html="p.long" />
            <p v-else class="text-bone-dim">{{ plain(p.short) }}</p>
          </div>

          <aside class="space-y-10 lg:col-span-3">
            <div>
              <h3 class="eyebrow mb-4">Stack</h3>
              <ul class="flex flex-wrap gap-2">
                <li v-for="t in p.tech || []" :key="t" class="chip">{{ t }}</li>
              </ul>
            </div>
            <div>
              <h3 class="eyebrow mb-3">Timeline</h3>
              <p class="text-sm text-bone">{{ projectRange(p) }}</p>
            </div>
            <div v-if="p.demo || p.repo" class="flex flex-col gap-3">
              <a v-if="p.demo" :href="p.demo" target="_blank" rel="noopener" class="btn-primary justify-between">
                Visit live product <span aria-hidden="true">↗</span>
              </a>
              <a v-if="p.repo" :href="p.repo" target="_blank" rel="noopener" class="btn-ghost justify-between">
                Read the source <span aria-hidden="true">↗</span>
              </a>
            </div>
            <NuxtLink :to="{ path: '/ask', query: { q: `Tell me more about ${p.title}` } }" class="link-u inline-block text-sm text-bone-dim hover:text-bone">
              Ask Chitti about this project →
            </NuxtLink>
          </aside>
        </div>
      </div>
    </article>

    <!-- Close -->
    <section class="shell border-t border-line py-[var(--section-y)] text-center">
      <p class="eyebrow mb-6">Next</p>
      <h2 class="display text-display-sm">Have something worth <span class="serif-em text-ion">building?</span></h2>
      <div class="mt-10 flex flex-wrap justify-center gap-3">
        <NuxtLink to="/contact" class="btn-primary">Get in touch <span class="btn-arrow" aria-hidden="true">→</span></NuxtLink>
        <NuxtLink to="/about" class="btn-ghost">More about me</NuxtLink>
      </div>
    </section>
  </div>
</template>
