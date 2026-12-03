<script setup lang="ts">
/**
 * Media library browser: search, filter (type / account / folder), preview, rename (title only),
 * copy URL, and — in picker mode — choose an asset for a form field.
 * Nothing here deletes or renames anything on Cloudinary.
 */
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { formatBytes } from '~/composables/useCloudinaryUpload'

const props = withDefaults(defineProps<{ picker?: boolean; accept?: 'image' | 'video' | 'any'; refreshKey?: number }>(), {
  picker: false, accept: 'any', refreshKey: 0,
})
const emit = defineEmits<{ select: [asset: any] }>()

const items = ref<any[]>([])
const total = ref(0)
const loading = ref(false)
const error = ref('')
const accounts = ref<any[]>([])
const filters = reactive({ q: '', type: props.accept === 'any' ? '' : props.accept, account: '', folder: '', page: 1 })
const limit = 30
const preview = ref<any | null>(null)
const editTitle = ref('')
const savingTitle = ref(false)
const copiedId = ref('')

const pages = computed(() => Math.max(1, Math.ceil(total.value / limit)))

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res: any = await $fetch('/api/admin/media', { query: { ...filters, limit } })
    items.value = res.items
    total.value = res.total
  } catch (e: any) {
    error.value = e?.data?.statusMessage || 'Could not load the media library.'
  } finally {
    loading.value = false
  }
}

let t: ReturnType<typeof setTimeout> | undefined
watch(() => [filters.q, filters.folder], () => { clearTimeout(t); t = setTimeout(() => { filters.page = 1; load() }, 300) })
watch(() => [filters.type, filters.account], () => { filters.page = 1; load() })
watch(() => filters.page, load)
watch(() => props.refreshKey, load)

onMounted(async () => {
  load()
  try { accounts.value = ((await $fetch('/api/admin/cloudinary/accounts')) as any).accounts } catch { /* filters just won't list accounts */ }
})

function open(a: any) { preview.value = a; editTitle.value = a.title || '' }
async function saveTitle() {
  if (!preview.value) return
  savingTitle.value = true
  try {
    await $fetch(`/api/admin/media/${preview.value.id}`, { method: 'PATCH', body: { title: editTitle.value } })
    preview.value.title = editTitle.value
    const row = items.value.find(i => i.id === preview.value.id)
    if (row) row.title = editTitle.value
  } catch (e: any) {
    error.value = e?.data?.statusMessage || 'Could not save the title.'
  } finally {
    savingTitle.value = false
  }
}
async function copy(a: any) {
  try { await navigator.clipboard.writeText(a.secure_url); copiedId.value = a.id; setTimeout(() => (copiedId.value = ''), 1500) } catch { /* blocked */ }
}
function thumb(a: any) {
  if (!a.secure_url?.includes('/upload/')) return a.secure_url
  const [head, tail] = a.secure_url.split('/upload/')
  if (a.resource_type === 'video') return `${head}/upload/so_0,f_jpg,w_400,c_limit/${tail.replace(/\.[a-z0-9]+$/i, '.jpg')}`
  return `${head}/upload/f_auto,q_auto,w_400,c_limit/${tail}`
}
function pick(a: any) { emit('select', a); preview.value = null }
function dims(a: any) {
  const parts = [a.format?.toUpperCase(), formatBytes(a.bytes)]
  if (a.width && a.height) parts.push(`${a.width}×${a.height}`)
  if (a.duration) parts.push(`${Math.round(a.duration)}s`)
  return parts.filter(Boolean).join(' · ')
}
defineExpose({ reload: load })
</script>

<template>
  <div>
    <!-- Filters -->
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input v-model="filters.q" type="search" class="px-3 py-2 text-sm" placeholder="Search title, file name, public ID…" aria-label="Search media">
      <select v-model="filters.type" class="px-3 py-2 text-sm" :disabled="accept !== 'any'" aria-label="Type">
        <option value="">Images and videos</option>
        <option value="image">Images</option>
        <option value="video">Videos</option>
      </select>
      <select v-model="filters.account" class="px-3 py-2 text-sm" aria-label="Account">
        <option value="">All accounts</option>
        <option v-for="a in accounts" :key="a.id" :value="a.id">{{ a.display_name }} ({{ a.cloud_name }})</option>
      </select>
      <input v-model="filters.folder" class="px-3 py-2 text-sm" placeholder="Folder, e.g. portfolio/projects" aria-label="Folder">
    </div>

    <p v-if="error" class="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800">{{ error }}</p>

    <div v-if="loading && !items.length" class="py-16 text-center text-sm text-gray-500">Loading media…</div>
    <div v-else-if="!items.length && !error" class="mt-6 rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
      <p class="font-semibold text-gray-900">{{ filters.q || filters.type || filters.account || filters.folder ? 'No media matches these filters' : 'The library is empty' }}</p>
      <p class="mt-1 text-sm text-gray-500">Upload files, or import what is already on your Cloudinary account from the Library page.</p>
    </div>

    <ul v-else class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" :class="loading && 'opacity-60'">
      <li v-for="a in items" :key="a.id" class="group overflow-hidden rounded-xl border border-gray-200 bg-white">
        <button type="button" class="relative block aspect-[4/3] w-full overflow-hidden bg-gray-100" :aria-label="`Preview ${a.title || a.public_id}`" @click="open(a)">
          <img :src="thumb(a)" alt="" loading="lazy" class="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]">
          <span v-if="a.resource_type === 'video'" class="absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">Video</span>
        </button>
        <div class="p-2.5">
          <p class="truncate text-xs font-medium text-gray-900" :title="a.title || a.public_id">{{ a.title || a.public_id.split('/').pop() }}</p>
          <p class="truncate text-[11px] text-gray-500">{{ a.account_name }} · {{ formatBytes(a.bytes) }}</p>
          <div class="mt-2 flex gap-3 text-[11px] font-semibold">
            <button v-if="picker" type="button" class="text-indigo-600" @click="pick(a)">Use this</button>
            <button type="button" class="text-gray-600 hover:text-gray-900" @click="copy(a)">{{ copiedId === a.id ? 'Copied' : 'Copy URL' }}</button>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="pages > 1" class="mt-5 flex items-center justify-between text-sm text-gray-600">
      <span>{{ total }} item{{ total === 1 ? '' : 's' }}</span>
      <div class="flex items-center gap-3">
        <button type="button" class="rounded-full border border-gray-300 px-3 py-1 disabled:opacity-40" :disabled="filters.page <= 1" @click="filters.page--">Previous</button>
        <span>Page {{ filters.page }} of {{ pages }}</span>
        <button type="button" class="rounded-full border border-gray-300 px-3 py-1 disabled:opacity-40" :disabled="filters.page >= pages" @click="filters.page++">Next</button>
      </div>
    </div>
    <p v-else-if="items.length" class="mt-4 text-sm text-gray-500">{{ total }} item{{ total === 1 ? '' : 's' }}</p>

    <!-- Preview / details -->
    <Teleport to="body">
      <div v-if="preview" class="admin-console fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" @click.self="preview = null" @keydown.esc="preview = null">
        <div class="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-5 text-[#16181F] shadow-xl">
          <div class="flex items-start justify-between gap-4">
            <p class="min-w-0 truncate font-mono text-xs text-gray-500">{{ preview.public_id }}</p>
            <button type="button" class="text-sm text-gray-500 hover:text-gray-900" @click="preview = null">Close</button>
          </div>
          <div class="mt-3 flex max-h-[55vh] items-center justify-center overflow-hidden rounded-xl bg-gray-100">
            <video v-if="preview.resource_type === 'video'" :src="preview.secure_url" controls playsinline class="max-h-[55vh] w-full" />
            <img v-else :src="preview.secure_url" alt="" class="max-h-[55vh] object-contain">
          </div>
          <dl class="mt-4 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2">
            <div><dt class="text-gray-500">Account</dt><dd class="text-gray-900">{{ preview.account_name }} ({{ preview.cloud_name }})</dd></div>
            <div><dt class="text-gray-500">Details</dt><dd class="text-gray-900">{{ dims(preview) }}</dd></div>
            <div><dt class="text-gray-500">Folder</dt><dd class="text-gray-900">{{ preview.folder || '—' }}</dd></div>
            <div><dt class="text-gray-500">Added</dt><dd class="text-gray-900">{{ new Date(preview.created_at).toLocaleString() }}</dd></div>
            <div class="sm:col-span-2"><dt class="text-gray-500">Asset ID</dt><dd class="font-mono text-gray-900">{{ preview.asset_id || '—' }}</dd></div>
          </dl>
          <div class="mt-4 flex gap-2">
            <input :value="preview.secure_url" readonly class="min-w-0 flex-1 px-2 py-1.5 font-mono text-xs" aria-label="URL" @focus="($event.target as HTMLInputElement).select()">
            <button type="button" class="rounded-full border border-gray-300 px-3 text-xs font-semibold" @click="copy(preview)">{{ copiedId === preview.id ? 'Copied' : 'Copy URL' }}</button>
          </div>
          <form class="mt-4 flex gap-2" @submit.prevent="saveTitle">
            <input v-model="editTitle" maxlength="200" class="min-w-0 flex-1 px-3 py-2 text-sm" placeholder="Title (used for search)" aria-label="Title">
            <button type="submit" class="rounded-full border border-gray-300 px-4 text-sm font-semibold disabled:opacity-50" :disabled="savingTitle || editTitle === (preview.title || '')">{{ savingTitle ? 'Saving…' : 'Save title' }}</button>
          </form>
          <button v-if="picker" type="button" class="mt-4 w-full rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white" @click="pick(preview)">Use this {{ preview.resource_type }}</button>
        </div>
      </div>
    </Teleport>
  </div>
</template>
