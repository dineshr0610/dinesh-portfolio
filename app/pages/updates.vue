<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <header class="shell pb-14">
      <p class="eyebrow-index mb-8 flex items-center gap-2">
        <span class="h-1.5 w-1.5 rounded-full bg-signal motion-safe:animate-pulse" aria-hidden="true" />
        Now · the working log
      </p>
      <SplitWords
        tag="h1"
        intro
        class="display text-display-lg text-balance"
        :segments="[{ text: 'What I’m', br: true }, { text: 'on', class: 'serif-em text-ion' }, { text: 'right now.' }]"
      />
    </header>

    <section class="shell pb-[var(--section-y)]">
      <div v-if="loading" class="space-y-6" aria-busy="true" aria-label="Loading updates">
        <div v-for="n in 3" :key="n" class="h-24 animate-pulse rounded-card bg-ink-1" />
      </div>

      <!-- Unavailable or empty: same calm state (error details are never shown to visitors) -->
      <div v-else-if="error || updates.length === 0" class="rounded-panel border border-dashed border-line-strong p-8 md:p-14">
        <p class="eyebrow mb-4 text-bone-faint">{{ error ? 'Log unavailable' : 'Nothing logged yet' }}</p>
        <p class="max-w-xl font-display text-2xl leading-snug text-bone">
          The log is quiet for now. The best view of what I’m working on is my latest case study, or just ask.
        </p>
        <div class="mt-8 flex flex-wrap gap-3">
          <NuxtLink to="/projects" class="btn-primary">Latest work <span class="btn-arrow" aria-hidden="true">→</span></NuxtLink>
          <NuxtLink :to="{ path: '/ask', query: { q: 'What is Dinesh working on right now?' } }" class="btn-ghost">Ask Chitti</NuxtLink>
        </div>
      </div>

      <template v-else>
        <!-- Currently -->
        <article class="relative overflow-hidden rounded-panel border border-line bg-ink-1 p-8 md:p-12" :aria-labelledby="`upd-${updates[0].id}-title`" v-reveal>
          <div class="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-ion/10 blur-3xl" aria-hidden="true" />
          <div class="relative grid gap-10 lg:grid-cols-12">
            <div class="lg:col-span-8">
              <p class="eyebrow mb-5 text-signal">Currently · {{ formatDate(updates[0].date) }}</p>
              <h2 :id="`upd-${updates[0].id}-title`" class="font-display text-[clamp(1.75rem,3.4vw,3rem)] leading-[1.08] text-bone text-balance">{{ updates[0].title }}</h2>
              <div v-if="updates[0].short || updates[0].body" class="rich mt-6 max-w-prose" v-html="updates[0].short || updates[0].body" />
              <ul v-if="updates[0].tags?.length" class="mt-6 flex flex-wrap gap-2">
                <li v-for="t in updates[0].tags" :key="t" class="chip">{{ t }}</li>
              </ul>
            </div>
            <div v-if="updates[0].media?.type === 'video' || updates[0].image" class="lg:col-span-4">
              <video v-if="updates[0].media?.type === 'video'" :src="updates[0].media.src" :poster="updates[0].media.poster" controls playsinline preload="metadata" class="aspect-video w-full rounded-card bg-ink-2 object-cover" />
              <img v-else :src="cld(updates[0].image, 800)" :alt="updates[0].title" loading="lazy" class="aspect-[4/3] w-full rounded-card object-cover">
            </div>
          </div>
        </article>

        <!-- Log -->
        <ol v-if="updates.length > 1" class="mt-16" v-reveal="{ stagger: '[data-r]', each: 0.06 }">
          <li
            v-for="u in updates.slice(1)"
            :key="u.id"
            data-r
            class="grid gap-4 border-t border-line py-8 md:grid-cols-[10rem_1fr_12rem] md:gap-10"
            :aria-labelledby="`upd-${u.id}-title`"
          >
            <time class="font-mono text-xs uppercase tracking-[0.12em] text-bone-faint">{{ formatDate(u.date) }}</time>
            <div>
              <h2 :id="`upd-${u.id}-title`" class="font-display text-xl leading-snug text-bone">{{ u.title }}</h2>
              <div v-if="u.short" class="rich mt-3 text-sm" v-html="u.short" />
              <div v-else-if="u.body" class="rich mt-3 text-sm" v-html="u.body" />
              <ul v-if="u.tags?.length" class="mt-4 flex flex-wrap gap-2">
                <li v-for="t in u.tags" :key="t" class="chip">{{ t }}</li>
              </ul>
            </div>
            <div v-if="u.media?.type === 'video' || u.image">
              <video v-if="u.media?.type === 'video'" :src="u.media.src" :poster="u.media.poster" controls playsinline preload="metadata" class="aspect-video w-full rounded-xl bg-ink-2 object-cover" />
              <img v-else :src="cld(u.image, 480)" :alt="u.title" loading="lazy" class="aspect-video w-full rounded-xl object-cover">
            </div>
          </li>
        </ol>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import { cld } from '~/utils/media'

useHead({ title: 'Now — Dinesh R' })

type UpdateItem = {
  id: string
  title: string
  date?: string
  published_at?: string
  short?: string
  body?: string
  image?: string
  media?: { type: 'video' | 'audio'; src: string; poster?: string } | null
  tags?: string[]
}

const { data: updatesData, pending: loading, error: fetchError } = await useAsyncData(
  'public-updates',
  async () => {
    const data = await $fetch('/api/public/updates') as any[]
    return (data || []).map(item => ({
      ...item,
      date: item.published_at
    }))
  }
)

const updates = computed(() => Array.isArray(updatesData.value) ? updatesData.value : [])
const error = computed(() => fetchError.value?.message || null)

function formatDate(d?: string) {
  if (!d) return ''
  try {
    const dt = new Date(d)
    if (isNaN(dt.getTime())) return d
    return dt.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  } catch {
    return d
  }
}
</script>

<style scoped>
@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-fade-in-up {
  animation: fadeInUp 0.6s ease-out both;
}
</style>