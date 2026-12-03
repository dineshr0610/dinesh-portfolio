<script setup lang="ts">
/**
 * Profile & site text: edits the text that used to be hard-coded in the Home, About, Contact pages
 * and the footer. Stored in `site_content`; empty fields fall back to the original text.
 */
import { ref, reactive, onMounted } from 'vue'
import { errMessage } from '~/utils/admin'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Profile & site text — Console' })

const { show } = useToast()
const loading = ref(true)
const loadError = ref('')
const tableMissing = ref(false)
const saving = ref('')
const updatedAt = ref<Record<string, string>>({})

const profile = reactive<any>({})
const home = reactive<{ lede: string; intro: string; capabilities: any[] }>({ lede: '', intro: '', capabilities: [] })
const about = reactive<{ intro: string[]; principles: any[]; toolkit: any[]; education: any[] }>({ intro: [], principles: [], toolkit: [], education: [] })
const customAboutIntro = ref(false)
const customLede = ref(false)

onMounted(async () => {
  try {
    const res: any = await $fetch('/api/admin/site-content')
    tableMissing.value = res.tableMissing
    updatedAt.value = res.updatedAt
    Object.assign(profile, res.content.profile)
    Object.assign(home, {
      lede: res.content.home.lede || '',
      intro: res.content.home.intro,
      capabilities: res.content.home.capabilities.map((c: any) => ({ ...c, itemsText: (c.items || []).join(', ') })),
    })
    customLede.value = !!res.content.home.lede
    Object.assign(about, structuredClone(res.content.about))
    customAboutIntro.value = !!res.content.about.intro?.length
    if (!about.intro?.length) about.intro = ['']
  } catch (e) {
    loadError.value = errMessage(e, 'Could not load site text.')
  } finally {
    loading.value = false
  }
})

async function save(key: 'profile' | 'home' | 'about') {
  saving.value = key
  try {
    let body: any
    if (key === 'profile') body = { ...profile }
    if (key === 'home') {
      body = {
        lede: customLede.value ? home.lede : null,
        intro: home.intro,
        capabilities: home.capabilities.map((c: any) => ({ title: c.title, line: c.line, items: String(c.itemsText || '').split(',').map((s: string) => s.trim()).filter(Boolean) })),
      }
    }
    if (key === 'about') body = { ...about, intro: customAboutIntro.value ? about.intro.filter((p: string) => p.trim()) : null }
    await $fetch(`/api/admin/site-content/${key}`, { method: 'PUT', body })
    updatedAt.value = { ...updatedAt.value, [key]: new Date().toISOString() }
    show('success', 'Saved. The public site shows the change within about a minute.')
  } catch (e) {
    show('error', errMessage(e, 'Could not save.'), 7000)
  } finally {
    saving.value = ''
  }
}

function move(list: any[], i: number, d: number) {
  const j = i + d
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
}

const PROFILE_FIELDS = [
  { k: 'name', label: 'Name' },
  { k: 'tagline', label: 'Tagline (footer)', wide: true },
  { k: 'location', label: 'Based in' },
  { k: 'studying', label: 'Studying' },
  { k: 'focus', label: 'Focus' },
  { k: 'availability', label: 'Availability / status' },
  { k: 'email', label: 'Public email', type: 'email' },
  { k: 'github_url', label: 'GitHub URL', type: 'url' },
  { k: 'linkedin_url', label: 'LinkedIn URL', type: 'url' },
  { k: 'resume_url', label: 'Résumé URL', hint: 'A link to your résumé PDF (e.g. Google Drive share link), or the built-in /Dinesh_Resume.pdf.' },
]
const when = (k: string) => updatedAt.value[k] ? `Last saved ${new Date(updatedAt.value[k]).toLocaleString()}` : 'Showing the original text'
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <h1 class="text-2xl font-bold text-gray-900">Profile & site text</h1>
    <p class="mb-8 mt-1 max-w-2xl text-sm text-gray-500">
      Text shown on the Home, About and Contact pages and in the footer. Leaving a field empty keeps the original text.
      Projects, achievements, timeline and gallery have their own sections.
    </p>

    <div v-if="loading" class="py-16 text-center text-sm text-gray-500">Loading…</div>
    <p v-else-if="loadError" class="rounded-xl bg-red-50 p-6 text-sm text-red-800">{{ loadError }}</p>
    <template v-else>
      <div v-if="tableMissing" class="mb-8 rounded-xl bg-amber-50 p-5 text-sm text-amber-900">
        <p class="font-semibold">Editing is not enabled yet</p>
        <p class="mt-1">The <code>site_content</code> table does not exist. The SQL is ready in <code>docs/proposed-migrations/005_site_content.sql</code>;
          after you approve and run it in the Supabase SQL editor, the Save buttons below will work. The site currently shows the original text.</p>
      </div>

      <!-- Profile -->
      <section class="mb-8 rounded-xl bg-white p-6 shadow-sm">
        <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-lg font-semibold">Profile & contact</h2>
          <span class="text-xs text-gray-500">{{ when('profile') }}</span>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <label v-for="f in PROFILE_FIELDS" :key="f.k" class="block text-sm" :class="f.wide && 'sm:col-span-2'">{{ f.label }}
            <input v-model="profile[f.k]" :type="f.type || 'text'" class="mt-1 w-full px-3 py-2">
            <span v-if="f.hint" class="mt-1 block text-xs text-gray-500">{{ f.hint }}</span>
          </label>
        </div>
        <div class="mt-5 flex justify-end">
          <button type="button" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60" :disabled="!!saving || tableMissing" @click="save('profile')">{{ saving === 'profile' ? 'Saving…' : 'Save profile' }}</button>
        </div>
      </section>

      <!-- Home -->
      <section class="mb-8 rounded-xl bg-white p-6 shadow-sm">
        <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-lg font-semibold">Home page</h2>
          <span class="text-xs text-gray-500">{{ when('home') }}</span>
        </div>
        <label class="flex items-center gap-2 text-sm"><input v-model="customLede" type="checkbox"> Replace the hero introduction paragraph</label>
        <textarea v-if="customLede" v-model="home.lede" rows="3" class="mt-2 w-full px-3 py-2 text-sm" placeholder="I'm Dinesh, a frontend engineer…" />
        <label class="mt-5 block text-sm">“01 — Intro” statement
          <textarea v-model="home.intro" rows="3" class="mt-1 w-full px-3 py-2 text-sm" />
        </label>

        <h3 class="mt-6 text-sm font-semibold text-gray-900">Capabilities</h3>
        <div v-for="(c, i) in home.capabilities" :key="i" class="mt-3 grid gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-[1fr_auto]">
          <div class="space-y-2">
            <input v-model="c.title" class="w-full px-3 py-1.5 text-sm" placeholder="Title" aria-label="Capability title">
            <input v-model="c.line" class="w-full px-3 py-1.5 text-sm" placeholder="One-line description" aria-label="Capability description">
            <input v-model="c.itemsText" class="w-full px-3 py-1.5 text-sm" placeholder="Skills, comma separated" aria-label="Capability skills">
          </div>
          <div class="flex gap-2 text-xs sm:flex-col">
            <button type="button" class="text-gray-600" @click="move(home.capabilities, i, -1)">↑</button>
            <button type="button" class="text-gray-600" @click="move(home.capabilities, i, 1)">↓</button>
            <button type="button" class="text-red-700" @click="home.capabilities.splice(i, 1)">Remove</button>
          </div>
        </div>
        <button v-if="home.capabilities.length < 6" type="button" class="mt-3 text-sm font-semibold text-indigo-600" @click="home.capabilities.push({ title: '', line: '', itemsText: '' })">+ Add capability</button>
        <div class="mt-5 flex justify-end">
          <button type="button" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60" :disabled="!!saving || tableMissing" @click="save('home')">{{ saving === 'home' ? 'Saving…' : 'Save home page' }}</button>
        </div>
      </section>

      <!-- About -->
      <section class="mb-8 rounded-xl bg-white p-6 shadow-sm">
        <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="text-lg font-semibold">About page</h2>
          <span class="text-xs text-gray-500">{{ when('about') }}</span>
        </div>

        <label class="flex items-center gap-2 text-sm"><input v-model="customAboutIntro" type="checkbox"> Replace the introduction paragraphs</label>
        <div v-if="customAboutIntro" class="mt-2 space-y-2">
          <div v-for="(p, i) in about.intro" :key="i" class="flex gap-2">
            <textarea v-model="about.intro[i]" rows="3" class="w-full px-3 py-2 text-sm" :aria-label="`Paragraph ${i + 1}`" />
            <button type="button" class="self-start text-xs text-red-700" @click="about.intro.splice(i, 1)">Remove</button>
          </div>
          <button v-if="about.intro.length < 6" type="button" class="text-sm font-semibold text-indigo-600" @click="about.intro.push('')">+ Add paragraph</button>
        </div>

        <h3 class="mt-6 text-sm font-semibold text-gray-900">Working principles</h3>
        <div v-for="(p, i) in about.principles" :key="'p' + i" class="mt-3 flex gap-2 rounded-xl border border-gray-200 p-3">
          <div class="flex-1 space-y-2">
            <input v-model="p.title" class="w-full px-3 py-1.5 text-sm" placeholder="Principle" aria-label="Principle title">
            <textarea v-model="p.body" rows="2" class="w-full px-3 py-1.5 text-sm" placeholder="Explanation" aria-label="Principle text" />
          </div>
          <div class="flex flex-col gap-1 text-xs">
            <button type="button" @click="move(about.principles, i, -1)">↑</button>
            <button type="button" @click="move(about.principles, i, 1)">↓</button>
            <button type="button" class="text-red-700" @click="about.principles.splice(i, 1)">Remove</button>
          </div>
        </div>
        <button v-if="about.principles.length < 6" type="button" class="mt-3 text-sm font-semibold text-indigo-600" @click="about.principles.push({ title: '', body: '' })">+ Add principle</button>

        <h3 class="mt-6 text-sm font-semibold text-gray-900">Toolkit (skills)</h3>
        <div v-for="(t, i) in about.toolkit" :key="'t' + i" class="mt-3 flex gap-2 rounded-xl border border-gray-200 p-3">
          <div class="grid flex-1 gap-2 sm:grid-cols-[10rem_1fr]">
            <input v-model="t.area" class="px-3 py-1.5 text-sm" placeholder="Area" aria-label="Toolkit area">
            <input v-model="t.items" class="px-3 py-1.5 text-sm" placeholder="Skills, comma separated" aria-label="Toolkit skills">
          </div>
          <div class="flex flex-col gap-1 text-xs">
            <button type="button" @click="move(about.toolkit, i, -1)">↑</button>
            <button type="button" @click="move(about.toolkit, i, 1)">↓</button>
            <button type="button" class="text-red-700" @click="about.toolkit.splice(i, 1)">Remove</button>
          </div>
        </div>
        <button v-if="about.toolkit.length < 10" type="button" class="mt-3 text-sm font-semibold text-indigo-600" @click="about.toolkit.push({ area: '', items: '' })">+ Add toolkit row</button>

        <h3 class="mt-6 text-sm font-semibold text-gray-900">Education</h3>
        <div v-for="(e, i) in about.education" :key="'e' + i" class="mt-3 flex gap-2 rounded-xl border border-gray-200 p-3">
          <div class="grid flex-1 gap-2 sm:grid-cols-[9rem_1fr]">
            <input v-model="e.years" class="px-3 py-1.5 text-sm" placeholder="2023 — 2028" aria-label="Years">
            <input v-model="e.school" class="px-3 py-1.5 text-sm" placeholder="School" aria-label="School">
            <input v-model="e.detail" class="px-3 py-1.5 text-sm sm:col-span-2" placeholder="Degree / detail" aria-label="Detail">
          </div>
          <div class="flex flex-col gap-1 text-xs">
            <button type="button" @click="move(about.education, i, -1)">↑</button>
            <button type="button" @click="move(about.education, i, 1)">↓</button>
            <button type="button" class="text-red-700" @click="about.education.splice(i, 1)">Remove</button>
          </div>
        </div>
        <button v-if="about.education.length < 10" type="button" class="mt-3 text-sm font-semibold text-indigo-600" @click="about.education.push({ years: '', school: '', detail: '' })">+ Add education</button>

        <div class="mt-5 flex justify-end">
          <button type="button" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60" :disabled="!!saving || tableMissing" @click="save('about')">{{ saving === 'about' ? 'Saving…' : 'Save about page' }}</button>
        </div>
      </section>

      <p class="text-xs text-gray-500">Still in code (not editable here): portrait photos, the résumé PDF file in <code>public/</code>, page headlines and the Chitti page copy. See the final report.</p>
    </template>
  </div>
</template>
