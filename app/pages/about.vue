<script setup lang="ts">
import { computed } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'
import Portrait from '~/components/Portrait.vue'
import { pad2 } from '~/utils/media'

useHead({ title: 'About — Dinesh R' })

const { data: projectsData } = await useFetch<any[]>('/api/projects')
const projects = computed(() => (projectsData.value || []).filter((p: any) => !p.hidden))

const principles = [
  { title: 'Speed is a feature.', body: 'A fast first paint and a responsive tap say more about care than any animation can.' },
  { title: 'Motion should explain.', body: 'Every transition earns its place by showing where something came from, or where it went.' },
  { title: 'AI should show its work.', body: 'Useful assistants cite their sources, admit what they don’t know, and hand off to a human.' },
]

const toolkit = [
  { area: 'Frontend', items: 'HTML, CSS, JavaScript, TypeScript, Vue 3, Nuxt, Tailwind CSS, Bootstrap, GSAP, Three.js' },
  { area: 'Backend', items: 'Node.js, Express, Nitro server routes, Flask (ML services), Spring Boot basics' },
  { area: 'Data', items: 'Supabase / Postgres, pgvector, MongoDB, SQL' },
  { area: 'Applied AI', items: 'RAG pipelines, embeddings, hybrid search, OpenRouter LLMs, collaborative filtering, pandas, NumPy' },
  { area: 'Tooling', items: 'Git & GitHub, Vercel, Render, Cloudinary, Docker (learning), VS Code' },
]

const education = [
  { years: '2023 — 2028', school: 'SSN College of Engineering', detail: 'M.Tech (Integrated) · Computer Science & Engineering' },
  { years: '2023 — 2026', school: 'NxtWave · CCBP 4.0 Academy', detail: 'Fellow · Full-stack development' },
]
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

        <div class="mt-14 grid gap-8 md:grid-cols-2" v-reveal>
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
          <p class="eyebrow mb-5">Open to internships · Remote ready</p>
          <a href="mailto:dinesh2370049@ssn.edu.in" class="link-u break-all font-display text-[clamp(1.5rem,3.4vw,2.75rem)] text-bone sm:break-normal">dinesh2370049@ssn.edu.in</a>
        </div>
        <div class="flex flex-wrap gap-3">
          <a href="/Dinesh_Resume.pdf" target="_blank" rel="noopener" class="btn-primary">Résumé ↗</a>
          <a href="https://github.com/dineshr0610" target="_blank" rel="noopener" class="btn-ghost">GitHub ↗</a>
          <a href="https://www.linkedin.com/in/dineshr0610" target="_blank" rel="noopener" class="btn-ghost">LinkedIn ↗</a>
        </div>
      </div>
    </section>
  </div>
</template>
