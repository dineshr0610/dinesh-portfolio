<script setup lang="ts">
/**
 * Bulk gallery: upload many photos/videos, review titles, then create one gallery item per file.
 * Items are created as drafts unless "Publish immediately" is ticked.
 */
import { ref } from 'vue'
import MediaUploader from '~/components/admin/MediaUploader.vue'
import MediaLibrary from '~/components/admin/MediaLibrary.vue'
import { errMessage } from '~/utils/admin'
import { titleFromName, videoPoster } from '~/utils/cloudinary'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Add gallery items — Console' })

type Row = { key: string; asset: any; title: string; description: string; status: 'ready' | 'saving' | 'saved' | 'error'; error: string }
const rows = ref<Row[]>([])
const publish = ref(false)
const date = ref(new Date().toISOString().split('T')[0])
const tags = ref('')
const saving = ref(false)
const showLibrary = ref(false)
const { show } = useToast()

function add(asset: any) {
  if (!asset?.secure_url || rows.value.some(r => r.asset.secure_url === asset.secure_url)) return
  rows.value.push({ key: asset.id || asset.secure_url, asset, title: titleFromName(asset.title || asset.public_id), description: '', status: 'ready', error: '' })
}

async function createAll() {
  saving.value = true
  let ok = 0
  for (const r of rows.value.filter(r => r.status === 'ready' || r.status === 'error')) {
    r.status = 'saving'; r.error = ''
    try {
      const type = r.asset.resource_type === 'video' ? 'video' : 'image'
      await $fetch('/api/admin/gallery/create', {
        method: 'POST',
        body: {
          title: r.title || 'Untitled',
          description: r.description || null,
          type,
          src: r.asset.secure_url,
          poster: type === 'video' ? videoPoster(r.asset.secure_url) : null,
          tags: tags.value.split(',').map(t => t.trim()).filter(Boolean),
          published: publish.value,
          published_at: date.value || null,
        },
      })
      r.status = 'saved'; ok++
    } catch (e) {
      r.status = 'error'; r.error = errMessage(e, 'Could not create the item.')
    }
  }
  saving.value = false
  if (ok) show('success', `${ok} gallery item${ok === 1 ? '' : 's'} created${publish.value ? ' and published' : ' as drafts'}.`)
}
</script>

<template>
  <div class="mx-auto max-w-5xl">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold">Add gallery items</h1>
        <p class="mt-1 max-w-2xl text-sm text-gray-500">Upload many photos or videos (or pick from the library); each one becomes a gallery item. Review the titles, then create them all.</p>
      </div>
      <NuxtLink to="/admin/gallery" class="text-sm text-gray-500 hover:underline">← Gallery</NuxtLink>
    </div>

    <section class="rounded-xl bg-white p-6 shadow-sm">
      <MediaUploader folder="portfolio/gallery" :tags="['gallery']" @uploaded="add" />
      <button type="button" class="mt-4 text-sm font-semibold text-indigo-600" @click="showLibrary = !showLibrary">{{ showLibrary ? 'Hide library' : 'Or pick existing media from the library' }}</button>
      <div v-if="showLibrary" class="mt-4 border-t border-gray-200 pt-4">
        <MediaLibrary picker @select="add" />
      </div>
    </section>

    <section v-if="rows.length" class="mt-8 rounded-xl bg-white p-6 shadow-sm">
      <h2 class="text-lg font-semibold">Review ({{ rows.length }})</h2>
      <ul class="mt-4 space-y-3">
        <li v-for="r in rows" :key="r.key" class="flex flex-col gap-3 rounded-xl border border-gray-200 p-3 sm:flex-row">
          <img :src="r.asset.resource_type === 'video' ? (videoPoster(r.asset.secure_url) || '') : r.asset.secure_url" alt="" class="h-24 w-full shrink-0 rounded-lg bg-gray-100 object-cover sm:w-36">
          <div class="min-w-0 flex-1 space-y-2">
            <input v-model="r.title" maxlength="200" class="w-full px-3 py-1.5 text-sm" aria-label="Title" :disabled="r.status === 'saved'">
            <textarea v-model="r.description" rows="2" class="w-full px-3 py-1.5 text-sm" placeholder="Description (optional)" aria-label="Description" :disabled="r.status === 'saved'" />
            <p class="text-xs" :class="r.status === 'error' ? 'text-red-700' : r.status === 'saved' ? 'text-emerald-700' : 'text-gray-500'">
              {{ r.asset.resource_type }} · {{ r.status === 'saved' ? 'Created' : r.status === 'saving' ? 'Creating…' : r.status === 'error' ? r.error : 'Ready' }}
            </p>
          </div>
          <button v-if="r.status !== 'saved'" type="button" class="self-start text-xs text-gray-500 hover:text-gray-900" @click="rows = rows.filter(x => x !== r)">Remove</button>
        </li>
      </ul>

      <div class="mt-6 grid gap-4 border-t border-gray-200 pt-5 sm:grid-cols-3">
        <label class="block text-sm">Date <input v-model="date" type="date" class="mt-1 w-full px-3 py-2"></label>
        <label class="block text-sm">Tags for all <input v-model="tags" class="mt-1 w-full px-3 py-2" placeholder="event, campus"></label>
        <label class="flex items-center gap-2 pt-6 text-sm"><input v-model="publish" type="checkbox"> Publish immediately</label>
      </div>
      <div class="mt-5 flex justify-end">
        <button type="button" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60" :disabled="saving || !rows.some(r => r.status === 'ready' || r.status === 'error')" @click="createAll">
          {{ saving ? 'Creating…' : `Create ${rows.filter(r => r.status === 'ready' || r.status === 'error').length} item(s)` }}
        </button>
      </div>
    </section>
  </div>
</template>
