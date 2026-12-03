<script setup lang="ts">
import { ref, onMounted } from 'vue'
import MediaUploader from '~/components/admin/MediaUploader.vue'
import MediaLibrary from '~/components/admin/MediaLibrary.vue'
import { loadUploadAccounts } from '~/composables/useCloudinaryUpload'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Media library — Console' })

const route = useRoute()
const showUpload = ref(route.query.upload === '1')
const refreshKey = ref(0)
const uploadedCount = ref(0)

// Import existing Cloudinary assets
const accounts = ref<any[]>([])
const imp = ref({ accountId: '', type: 'image' as 'image' | 'video', prefix: '' })
const importing = ref(false)
const importMsg = ref<{ ok: boolean; text: string } | null>(null)
const showImport = ref(false)

onMounted(async () => {
  try {
    const { usable, def } = await loadUploadAccounts()
    accounts.value = usable
    if (def) imp.value.accountId = def.id
  } catch { /* uploader shows its own error */ }
})

function onUploaded() {
  uploadedCount.value++
  refreshKey.value++
}

async function runImport() {
  importing.value = true
  importMsg.value = null
  let cursor: string | null = null
  let scanned = 0; let added = 0; let calls = 0
  try {
    do {
      const res: any = await $fetch('/api/admin/media/import', {
        method: 'POST',
        body: { accountId: imp.value.accountId, resourceType: imp.value.type, prefix: imp.value.prefix, cursor },
      })
      scanned += res.scanned; added += res.added; calls++
      cursor = res.next_cursor
      importMsg.value = { ok: true, text: `Scanned ${scanned} ${imp.value.type}s, added ${added} new…` }
    } while (cursor && calls < 20) // max 2,000 assets / 20 Admin API calls per run
    importMsg.value = {
      ok: true,
      text: `Done: scanned ${scanned} ${imp.value.type}s, added ${added} new to the library${cursor ? '. More remain — run import again to continue.' : '.'} Nothing was changed on Cloudinary.`,
    }
    refreshKey.value++
  } catch (e: any) {
    importMsg.value = { ok: false, text: e?.data?.statusMessage || 'Import failed.' }
  } finally {
    importing.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Media library</h1>
        <p class="mt-1 max-w-2xl text-sm text-gray-500">
          Every file uploaded from Admin, with the Cloudinary account it lives on. Content forms can upload directly or pick from here.
          Nothing in Admin deletes media.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold" @click="showImport = !showImport">{{ showImport ? 'Close import' : 'Import from Cloudinary' }}</button>
        <button type="button" class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700" @click="showUpload = !showUpload">{{ showUpload ? 'Close upload' : 'Upload files' }}</button>
      </div>
    </div>

    <section v-if="showUpload" class="mb-8 rounded-xl bg-white p-6 shadow-sm">
      <h2 class="mb-4 text-lg font-semibold text-gray-900">Upload</h2>
      <MediaUploader @uploaded="onUploaded" />
      <p v-if="uploadedCount" class="mt-3 text-sm text-emerald-700">{{ uploadedCount }} file{{ uploadedCount === 1 ? '' : 's' }} added to the library this session.</p>
    </section>

    <section v-if="showImport" class="mb-8 rounded-xl bg-white p-6 shadow-sm">
      <h2 class="text-lg font-semibold text-gray-900">Import existing Cloudinary media</h2>
      <p class="mt-1 text-sm text-gray-500">
        Adds files that are already on a Cloudinary account (for example ones uploaded through the Cloudinary console) to this library,
        so you can search and reuse them. Read-only on Cloudinary; uses one Admin API request per 100 files.
      </p>
      <form class="mt-4 grid gap-3 sm:grid-cols-4" @submit.prevent="runImport">
        <select v-model="imp.accountId" required class="px-3 py-2 text-sm" aria-label="Account">
          <option v-for="a in accounts" :key="a.id" :value="a.id">{{ a.display_name }} ({{ a.cloud_name }})</option>
        </select>
        <select v-model="imp.type" class="px-3 py-2 text-sm" aria-label="Type">
          <option value="image">Images</option>
          <option value="video">Videos</option>
        </select>
        <input v-model="imp.prefix" class="px-3 py-2 text-sm" placeholder="Folder prefix (optional)" aria-label="Folder prefix">
        <button type="submit" class="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60" :disabled="importing || !imp.accountId">{{ importing ? 'Importing…' : 'Import' }}</button>
      </form>
      <p v-if="importMsg" class="mt-3 text-sm" :class="importMsg.ok ? 'text-emerald-700' : 'text-red-700'" role="status">{{ importMsg.text }}</p>
    </section>

    <MediaLibrary :refresh-key="refreshKey" />
  </div>
</template>
