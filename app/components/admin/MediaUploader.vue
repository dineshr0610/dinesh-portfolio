<script setup lang="ts">
/**
 * Direct-to-Cloudinary uploader for Admin (multi-file, chunked large videos, retries).
 * Upload logic lives in composables/useCloudinaryUpload.ts. Emits `uploaded` with each
 * registered asset ({ secure_url, public_id, resource_type, … }).
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { MEDIA_TYPES, formatBytes, kindOf, loadUploadAccounts, slugifyName, uploadToCloudinary, type UploadKind } from '~/composables/useCloudinaryUpload'

const props = withDefaults(defineProps<{
  folder?: string
  multiple?: boolean
  accept?: UploadKind | 'any'
  tags?: string[]
  compact?: boolean
}>(), { folder: '', multiple: true, accept: 'any', tags: () => [], compact: false })
const emit = defineEmits<{ uploaded: [asset: any] }>()

type Status = 'queued' | 'hashing' | 'signing' | 'uploading' | 'registering' | 'done' | 'duplicate' | 'error' | 'canceled'
type Item = {
  id: number; file: File; kind: UploadKind | null; preview: string; name: string
  status: Status; progress: number; error: string; note: string; asset: any; duplicate: any
  ctrl: AbortController | null; hash: string | null; copied: boolean
}

const accounts = ref<any[]>([])
const accountId = ref('')
const folder = ref(props.folder)
const items = ref<Item[]>([])
const dragging = ref(false)
const loadError = ref('')
const loaded = ref(false)
const customNames = ref(false)
let uid = 0

const acceptAttr = computed(() => Object.keys(MEDIA_TYPES).filter(t => props.accept === 'any' || MEDIA_TYPES[t] === props.accept).join(','))
const selectedAccount = computed(() => accounts.value.find(a => a.id === accountId.value))
const busy = computed(() => items.value.some(i => ['hashing', 'signing', 'uploading', 'registering'].includes(i.status)))
const pending = computed(() => items.value.filter(i => i.kind && ['queued', 'error', 'canceled'].includes(i.status)).length)

onMounted(async () => {
  try {
    const { usable, def } = await loadUploadAccounts()
    accounts.value = usable
    if (def) {
      accountId.value = def.id
      if (!folder.value) folder.value = def.default_folder || ''
    }
  } catch (e: any) {
    loadError.value = e?.data?.statusMessage || 'Could not load Cloudinary accounts.'
  } finally {
    loaded.value = true
  }
})

onBeforeUnmount(() => items.value.forEach(i => { i.ctrl?.abort(); if (i.preview) URL.revokeObjectURL(i.preview) }))

function addFiles(list: FileList | File[] | null) {
  if (!list) return
  const files = Array.from(list).slice(0, props.multiple ? 50 : 1)
  if (!props.multiple) clearAll()
  for (const file of files) {
    const kind = kindOf(file)
    const item: Item = {
      id: ++uid, file, kind, preview: kind ? URL.createObjectURL(file) : '', name: slugifyName(file.name),
      status: 'queued', progress: 0, error: '', note: '', asset: null, duplicate: null, ctrl: null, hash: null, copied: false,
    }
    if (!kind || (props.accept !== 'any' && kind !== props.accept)) {
      item.status = 'error'
      item.error = `Unsupported file type (${file.type || 'unknown'}). Use ${props.accept === 'video' ? 'MP4, WebM or MOV' : props.accept === 'image' ? 'JPG, PNG, WebP, AVIF, GIF or SVG' : 'an image (JPG, PNG, WebP, AVIF, GIF, SVG) or video (MP4, WebM, MOV)'}.`
    }
    items.value.push(item)
  }
  // In single-file mode start right away: fewer clicks inside content forms
  if (!props.multiple && items.value[0]?.status === 'queued' && selectedAccount.value) upload(items.value[0])
}
function onDrop(e: DragEvent) {
  dragging.value = false
  addFiles(e.dataTransfer?.files ?? null)
}
function remove(item: Item) {
  item.ctrl?.abort()
  if (item.preview) URL.revokeObjectURL(item.preview)
  items.value = items.value.filter(i => i.id !== item.id)
}
function clearAll() {
  items.value.forEach(i => { i.ctrl?.abort(); if (i.preview) URL.revokeObjectURL(i.preview) })
  items.value = []
}

async function upload(item: Item, force = false) {
  if (!item.kind || !selectedAccount.value) return
  Object.assign(item, { error: '', note: '', progress: 0, duplicate: null, ctrl: new AbortController() })
  try {
    const res = await uploadToCloudinary(item.file, {
      accountId: accountId.value,
      folder: folder.value,
      publicId: customNames.value && item.name ? item.name : undefined,
      tags: props.tags,
      force,
      hash: item.hash,
      signal: item.ctrl!.signal,
      onPhase: p => { item.status = p },
      onProgress: p => { item.progress = p },
      onNote: n => { item.note = n },
    })
    if (res.kind === 'duplicate') {
      item.hash = res.hash
      item.duplicate = res.asset
      item.status = 'duplicate'
      return
    }
    item.asset = res.asset
    item.status = 'done'
    item.progress = 100
    emit('uploaded', res.asset)
  } catch (e: any) {
    if (e?.canceled) { item.status = 'canceled'; return }
    item.status = 'error'
    item.error = e?.message || 'Upload failed.'
  } finally {
    item.ctrl = null
    item.note = ''
  }
}

/** Upload everything that is waiting, two files at a time. */
async function uploadAll() {
  const queue = items.value.filter(i => i.kind && ['queued', 'error', 'canceled'].includes(i.status))
  const worker = async () => { for (let it = queue.shift(); it; it = queue.shift()) await upload(it) }
  await Promise.all([worker(), worker()])
}
function cancel(item: Item) { item.ctrl?.abort() }
function useExisting(item: Item) {
  item.asset = item.duplicate
  item.status = 'done'
  emit('uploaded', item.duplicate)
}
async function copy(item: Item) {
  if (!item.asset?.secure_url) return
  try { await navigator.clipboard.writeText(item.asset.secure_url); item.copied = true; setTimeout(() => (item.copied = false), 1500) } catch { /* clipboard blocked */ }
}

const LABEL: Record<Status, string> = {
  queued: 'Ready', hashing: 'Checking file…', signing: 'Preparing…', uploading: 'Uploading', registering: 'Saving…',
  done: 'Uploaded', duplicate: 'Already in library', error: 'Failed', canceled: 'Canceled',
}
const acceptLabel = computed(() => props.accept === 'any' ? 'images or videos' : props.accept + (props.multiple ? 's' : ''))
</script>

<template>
  <div class="space-y-4">
    <div v-if="loadError" class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ loadError }}</div>
    <div v-else-if="loaded && !accounts.length" class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
      No active Cloudinary account. <NuxtLink to="/admin/media/accounts" class="font-semibold underline">Add or enable one</NuxtLink> to upload.
    </div>

    <!-- Destination -->
    <div class="grid gap-3" :class="compact ? 'sm:grid-cols-2' : 'sm:grid-cols-2'">
      <label class="block text-sm">Upload to account
        <select v-model="accountId" class="mt-1 w-full px-3 py-2" :disabled="busy || !accounts.length">
          <option v-for="a in accounts" :key="a.id" :value="a.id">
            {{ a.display_name }} ({{ a.cloud_name }}){{ a.is_selected ? ' · default' : '' }}{{ a.usage_status === 'critical' ? ' · critical usage' : a.usage_status === 'near_limit' ? ' · near limit' : '' }}
          </option>
        </select>
      </label>
      <label class="block text-sm">Folder
        <input v-model="folder" maxlength="120" class="mt-1 w-full px-3 py-2" placeholder="portfolio/projects" :disabled="busy">
      </label>
    </div>
    <p v-if="selectedAccount && (selectedAccount.usage_status === 'near_limit' || selectedAccount.usage_status === 'critical')" class="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
      "{{ selectedAccount.display_name }}" is at {{ selectedAccount.usage_peak_percent?.toFixed(1) }}% of a quota. Uploads may fail; you can choose another account above.
    </p>

    <!-- Drop zone -->
    <label
      class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 text-center transition-colors"
      :class="[dragging ? 'border-indigo-500 bg-indigo-50/60' : 'border-gray-300 bg-white hover:border-gray-400', compact ? 'py-6' : 'py-10', !accounts.length && 'pointer-events-none opacity-50']"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <span class="text-sm font-semibold text-gray-900">Drop {{ acceptLabel }} here, or click to choose</span>
      <span class="mt-1 text-xs text-gray-500">
        {{ accept === 'video' ? 'MP4 · WebM · MOV' : accept === 'image' ? 'JPG · PNG · WebP · AVIF · GIF · SVG' : 'JPG · PNG · WebP · AVIF · GIF · SVG · MP4 · WebM · MOV' }}.
        Large videos upload in parts. Size limits come from the selected account.
      </span>
      <input type="file" class="sr-only" :accept="acceptAttr" :multiple="multiple" @change="addFiles(($event.target as HTMLInputElement).files); ($event.target as HTMLInputElement).value = ''">
    </label>

    <label v-if="!compact" class="flex items-center gap-2 text-sm text-gray-600">
      <input v-model="customNames" type="checkbox"> Choose file names (Cloudinary public IDs) before uploading
    </label>

    <!-- Queue -->
    <ul v-if="items.length" class="space-y-3">
      <li v-for="item in items" :key="item.id" class="flex gap-4 rounded-xl border border-gray-200 bg-white p-3">
        <div class="h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-gray-100">
          <img v-if="item.kind === 'image'" :src="item.preview" alt="" class="h-full w-full object-cover">
          <video v-else-if="item.kind === 'video'" :src="item.preview" muted playsinline preload="metadata" class="h-full w-full object-cover" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-start justify-between gap-3">
            <p class="truncate text-sm font-medium text-gray-900">{{ item.file.name }}</p>
            <span class="shrink-0 text-xs" :class="item.status === 'error' ? 'text-red-700' : item.status === 'done' ? 'text-emerald-700' : 'text-gray-500'">
              {{ LABEL[item.status] }}<template v-if="item.status === 'uploading'"> {{ item.progress }}%</template>
            </span>
          </div>
          <p class="text-xs text-gray-500">{{ item.kind || 'unsupported' }} · {{ formatBytes(item.file.size) }}<template v-if="item.file.size > 20 * 1024 * 1024 && item.kind"> · uploads in parts</template></p>

          <label v-if="customNames && !compact && ['queued', 'error', 'canceled'].includes(item.status)" class="mt-2 block text-xs text-gray-600">Public ID
            <input v-model="item.name" maxlength="120" pattern="[A-Za-z0-9_.\-]+" class="mt-1 w-full px-2 py-1 font-mono text-xs">
          </label>

          <div v-if="['uploading', 'registering', 'done'].includes(item.status)" class="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" :aria-valuenow="item.progress" aria-valuemin="0" aria-valuemax="100">
            <div class="h-full rounded-full bg-indigo-600 transition-[width] duration-300" :style="{ width: item.progress + '%' }" />
          </div>
          <p v-if="item.note" class="mt-1 text-xs text-amber-700">{{ item.note }}</p>
          <p v-if="item.error" class="mt-2 break-words text-xs text-red-700">{{ item.error }}</p>

          <div v-if="item.status === 'duplicate'" class="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span class="text-gray-600">This exact file is already in the library for this account.</span>
            <button type="button" class="font-semibold text-indigo-600" @click="useExisting(item)">Use existing</button>
            <button type="button" class="font-semibold text-gray-700" @click="upload(item, true)">Upload anyway</button>
          </div>

          <div v-if="item.status === 'done' && item.asset && !compact" class="mt-2 flex items-center gap-2">
            <input :value="item.asset.secure_url" readonly class="min-w-0 flex-1 px-2 py-1 font-mono text-xs" @focus="($event.target as HTMLInputElement).select()">
            <button type="button" class="text-xs font-semibold text-indigo-600" @click="copy(item)">{{ item.copied ? 'Copied' : 'Copy URL' }}</button>
          </div>

          <div class="mt-2 flex gap-3 text-xs">
            <button v-if="item.status === 'uploading'" type="button" class="font-semibold text-gray-700" @click="cancel(item)">Cancel</button>
            <button v-if="(item.status === 'error' || item.status === 'canceled' || (item.status === 'queued' && !multiple)) && item.kind" type="button" class="font-semibold text-indigo-600" :disabled="!selectedAccount" @click="upload(item)">{{ item.status === 'queued' ? 'Upload' : 'Retry' }}</button>
            <button v-if="!['uploading', 'signing', 'registering', 'hashing'].includes(item.status)" type="button" class="text-gray-500 hover:text-gray-800" @click="remove(item)">Remove</button>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="items.length && multiple" class="flex flex-wrap items-center gap-3">
      <button type="button" class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" :disabled="busy || !selectedAccount || !pending" @click="uploadAll">
        {{ busy ? 'Uploading…' : pending ? `Upload ${pending} file${pending === 1 ? '' : 's'}` : 'All uploaded' }}
      </button>
      <button type="button" class="text-sm text-gray-600 hover:text-gray-900" :disabled="busy" @click="clearAll">Clear list</button>
    </div>
  </div>
</template>
