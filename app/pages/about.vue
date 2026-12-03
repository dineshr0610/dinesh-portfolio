<script setup lang="ts">
import { computed } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import Portrait from '~/components/Portrait.vue'
import { pad2 } from '~/utils/media'

useHead({ title: 'About — Dinesh R' })

const { data: projectsData } = await useFetch<any[]>('/api/projects')
const projects = computed(() => (projectsData.value || []).filter((p: any) => !p.hidden))

// Editable in Admin → Profile & site text (falls back to the original text)
const site = useSiteContent()
const principles = computed(() => site.value.about.principles)
const toolkit = computed(() => site.value.about.toolkit)
const education = computed(() => site.value.about.education)
const profile = computed(() => site.value.profile)
</script>

<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <!-- ═══ Opening ═══ -->
    <section class="shell grid gap-14 pb-[var(--section-y)] lg:grid-cols-12 lg:gap-10">
      <div class="lg:col-span-7">
        <p class="eyebrow-index mb-8">About</p>
        <SplitWords
          tag="h1"
          intro
          class="display text-display-lg text-balance"
          :segments="[{ text: 'I build for' }, { text: 'the web,', br: true }, { text: 'with' }, { text: 'care.', class: 'serif-em text-ember' }]"
        />

        <div v-if="site.about.intro?.length" class="mt-14 grid gap-8 md:grid-cols-2" v-reveal>
          <p
            v-for="(para, i) in site.about.intro"
            :key="i"
            class="text-[1.0625rem] leading-relaxed"
            :class="[i === 0 ? 'text-bone first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-[4.2rem] first-letter:leading-[0.8] first-letter:text-ember' : 'text-bone-dim', i > 0 && i === site.about.intro.length - 1 && i % 2 === 0 ? 'md:col-span-2' : '']"
          >{{ para }}</p>
        </div>
        <div v-else class="mt-14 grid gap-8 md:grid-cols-2" v-reveal>
          <p class="text-[1.0625rem] leading-relaxed text-bone first-letter:float-left first-letter:mr-3 first-letter:font-serif first-letter:text-[4.2rem] first-letter:leading-[0.8] first-letter:text-ember">
            I’m Dinesh R, an M.Tech (Integrated) Computer Science student at SSN College of Engineering,
            and a frontend-leaning full-stack developer.
          </p>
          <p class="text-[1.0625rem] leading-relaxed text-bone-dim">
            My path wasn’t a straight line. I began in Aeronautical Engineering at MIT before choosing to start over
            in computer science. That decision taught me to commit fully to the work I actually care about.
          </p>
          <p class="text-[1.0625rem] leading-relaxed text-bone-dim md:col-span-2">
            Today I move between Vue and Nuxt interfaces, Node and Supabase back-ends, and applied AI: retrieval pipelines,
            embeddings and recommendation systems. This site, and <NuxtLink to="/ask" class="text-bone underline decoration-ion/50 underline-offset-4 hover:decoration-ion">Chitti</NuxtLink> inside it,
            is where those pieces meet.
          </p>
        </div>
      </div>

      <figure class="lg:col-span-5 lg:pt-6" v-reveal="{ y: 40 }">
        <Portrait class="aspect-[4/5] w-full rounded-panel border border-line" sizes="(min-width: 1024px) 34vw, 92vw" eager />
        <figcaption class="mt-4 flex justify-between font-mono text-[11px] uppercase tracking-[0.14em] text-bone-faint">
          <span>Dinesh R</span><span>India · {{ new Date().getFullYear() }}</span>
        </figcaption>
      </figure>
    </section>

    <!-- ═══ Principles ═══ -->
    <section class="border-y border-line bg-ink-1 py-[var(--section-y)]" aria-labelledby="principles">
      <div class="shell">
        <p id="principles" class="eyebrow mb-14 text-ember">Working principles</p>
        <ol class="grid gap-14 md:grid-cols-3 md:gap-10" v-reveal="{ stagger: '[data-r]', each: 0.12 }">
          <li v-for="(p, i) in principles" :key="p.title" data-r>
            <span class="font-mono text-xs text-bone-faint">{{ pad2(i + 1) }}</span>
            <h3 class="mt-6 font-serif text-[clamp(2rem,3.2vw,2.75rem)] italic leading-[1.05] text-bone">{{ p.title }}</h3>
            <p class="mt-5 max-w-xs leading-relaxed text-bone-dim">{{ p.body }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- ═══ Toolkit ═══ -->
    <section class="shell py-[var(--section-y)]" aria-labelledby="toolkit">
      <div class="grid gap-12 lg:grid-cols-12">
        <div class="lg:col-span-4">
          <p class="eyebrow-index mb-6">Toolkit</p>
          <h2 id="toolkit" class="display text-display-sm">What I reach <span class="serif-em">for.</span></h2>
        </div>
        <dl class="lg:col-span-8" v-reveal="{ stagger: '[data-r]' }">
          <div v-for="t in toolkit" :key="t.area" data-r class="grid gap-2 border-t border-line py-6 md:grid-cols-[12rem_1fr] md:gap-8">
            <dt class="font-mono text-xs uppercase tracking-[0.12em] text-bone-faint">{{ t.area }}</dt>
            <dd class="text-lg leading-relaxed text-bone">{{ t.items }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <!-- ═══ Education + work ═══ -->
    <section class="shell grid gap-16 pb-[var(--section-y)] lg:grid-cols-12" aria-label="Education and selected work">
      <div class="lg:col-span-6">
        <p class="eyebrow-index mb-8">Education</p>
        <ul v-reveal="{ stagger: '[data-r]' }">
          <li v-for="e in education" :key="e.school" data-r class="border-t border-line py-7">
            <p class="font-mono text-xs text-bone-faint">{{ e.years }}</p>
            <p class="mt-3 font-display text-2xl text-bone">{{ e.school }}</p>
            <p class="mt-1.5 text-bone-dim">{{ e.detail }}</p>
          </li>
        </ul>
      </div>
      <div class="lg:col-span-6">
        <p class="eyebrow-index mb-8">Selected work</p>
        <ul v-reveal="{ stagger: '[data-r]' }">
          <li v-for="(p, i) in projects" :key="p.id" data-r>
            <NuxtLink :to="`/projects#project-${p.id}`" class="group flex items-baseline gap-5 border-t border-line py-7">
              <span class="font-mono text-xs text-bone-faint">{{ pad2(i + 1) }}</span>
              <span class="flex-1 font-display text-2xl text-bone transition-transform duration-400 ease-out-expo group-hover:translate-x-1">{{ p.title }}</span>
              <span class="text-bone-faint transition-colors group-hover:text-ion" aria-hidden="true">→</span>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </section>

    <!-- ═══ Connect ═══ -->
    <section class="shell pb-[var(--section-y)]">
      <div class="flex flex-col gap-10 rounded-panel border border-line bg-ink-1 p-8 md:flex-row md:items-end md:justify-between md:p-14" v-reveal>
        <div>
          <p class="eyebrow mb-5">{{ profile.availability }} · Remote ready</p>
          <a :href="`mailto:${profile.email}`" class="link-u break-all font-display text-[clamp(1.5rem,3.4vw,2.75rem)] text-bone sm:break-normal">{{ profile.email }}</a>
        </div>
        <div class="flex flex-wrap gap-3">
          <a v-if="profile.resume_url" :href="profile.resume_url" target="_blank" rel="noopener" class="btn-primary">Résumé ↗</a>
          <a v-if="profile.github_url" :href="profile.github_url" target="_blank" rel="noopener" class="btn-ghost">GitHub ↗</a>
          <a v-if="profile.linkedin_url" :href="profile.linkedin_url" target="_blank" rel="noopener" class="btn-ghost">LinkedIn ↗</a>
        </div>
      </div>
    </section>
  </div>
</template>
