<script setup lang="ts">
/**
 * Direct-to-Cloudinary uploader for Admin.
 *  1. Client validates type and size  2. server signs (/api/admin/media/sign)
 *  3. browser uploads straight to Cloudinary with XHR (progress, cancel)
 *  4. server confirms and records the asset (/api/admin/media/register)
 * The API secret never reaches the browser; files never pass through Vercel.
 * Emits `uploaded` with the registered asset (secure_url, public_id, …).
 */
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'

const props = withDefaults(defineProps<{ folder?: string; multiple?: boolean; accept?: 'image' | 'video' | 'any' }>(), {
  folder: '',
  multiple: true,
  accept: 'any',
})
const emit = defineEmits<{ uploaded: [asset: any] }>()

const TYPES: Record<string, 'image' | 'video'> = {
  'image/jpeg': 'image', 'image/png': 'image', 'image/webp': 'image', 'image/avif': 'image', 'image/gif': 'image',
  'video/mp4': 'video', 'video/webm': 'video',
}
const acceptAttr = computed(() => Object.keys(TYPES).filter(t => props.accept === 'any' || TYPES[t] === props.accept).join(','))

type Status = 'queued' | 'hashing' | 'signing' | 'uploading' | 'registering' | 'done' | 'duplicate' | 'error' | 'canceled'
type Item = {
  id: number; file: File; kind: 'image' | 'video' | null; preview: string
  status: Status; progress: number; error: string; asset: any; duplicate: any; xhr: XMLHttpRequest | null
  hash: string | null; copied: boolean
}

const accounts = ref<any[]>([])
const accountId = ref('')
const folder = ref(props.folder)
const items = ref<Item[]>([])
const dragging = ref(false)
const loadError = ref('')
const loaded = ref(false)
let uid = 0

const usable = computed(() => accounts.value.filter(a => a.status === 'active' && a.has_secret))
const selectedAccount = computed(() => usable.value.find(a => a.id === accountId.value))
const busy = computed(() => items.value.some(i => ['hashing', 'signing', 'uploading', 'registering'].includes(i.status)))

onMounted(async () => {
  try {
    const res: any = await $fetch('/api/admin/cloudinary/accounts')
    accounts.value = res.accounts
    const def = usable.value.find(a => a.is_selected) || usable.value[0]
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

onBeforeUnmount(() => {
  items.value.forEach(i => { i.xhr?.abort(); URL.revokeObjectURL(i.preview) })
})

function addFiles(list: FileList | File[] | null) {
  if (!list) return
  const files = Array.from(list).slice(0, props.multiple ? 20 : 1)
  if (!props.multiple) clearAll()
  for (const file of files) {
    const kind = TYPES[file.type] ?? null
    const item: Item = { id: ++uid, file, kind, preview: kind ? URL.createObjectURL(file) : '', status: 'queued', progress: 0, error: '', asset: null, duplicate: null, xhr: null, hash: null, copied: false }
    if (!kind || (props.accept !== 'any' && kind !== props.accept)) {
      item.status = 'error'
      item.error = `Unsupported file type (${file.type || 'unknown'}). Use JPG, PNG, WebP, AVIF, GIF, MP4 or WebM.`
    }
    items.value.push(item)
  }
}
function onDrop(e: DragEvent) {
  dragging.value = false
  addFiles(e.dataTransfer?.files ?? null)
}
function remove(item: Item) {
  item.xhr?.abort()
  URL.revokeObjectURL(item.preview)
  items.value = items.value.filter(i => i.id !== item.id)
}
function clearAll() {
  items.value.forEach(i => { i.xhr?.abort(); URL.revokeObjectURL(i.preview) })
  items.value = []
}

function mb(n: number) { return `${(n / 1_000_000).toFixed(n < 10_000_000 ? 1 : 0)} MB` }
function fail(item: Item, msg: string) { item.status = 'error'; item.error = msg; item.xhr = null }

async function sha256(file: File): Promise<string | null> {
  if (file.size > 200_000_000 || !crypto?.subtle) return null
  const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

async function upload(item: Item, force = false) {
  if (!item.kind || !selectedAccount.value) return
  item.error = ''
  item.progress = 0
  item.duplicate = null
  try {
    if (!item.hash) { item.status = 'hashing'; item.hash = await sha256(item.file) }

    item.status = 'signing'
    const sig: any = await $fetch('/api/admin/media/sign', {
      method: 'POST',
      body: { accountId: accountId.value, resourceType: item.kind, folder: folder.value, contentHash: item.hash, force },
    })
    if (sig.duplicate) { item.status = 'duplicate'; item.duplicate = sig.duplicate; return }
    if (item.file.size > sig.maxBytes) {
      return fail(item, `File is ${mb(item.file.size)}; "${sig.accountName}" accepts ${item.kind}s up to ${mb(sig.maxBytes)}. Compress it or choose another account.`)
    }

    item.status = 'uploading'
    const result: any = await new Promise((resolve, reject) => {
      const fd = new FormData()
      for (const [k, v] of Object.entries(sig.fields)) fd.append(k, String(v))
      fd.append('file', item.file)
      const xhr = new XMLHttpRequest()
      item.xhr = xhr
      xhr.open('POST', sig.uploadUrl)
      xhr.upload.onprogress = (e) => { if (e.lengthComputable) item.progress = Math.round((e.loaded / e.total) * 100) }
      xhr.onload = () => {
        let body: any = {}
        try { body = JSON.parse(xhr.responseText) } catch { /* non-JSON */ }
        if (xhr.status >= 200 && xhr.status < 300) resolve(body)
        else reject(new Error(body?.error?.message || `Cloudinary rejected the upload (HTTP ${xhr.status}).`))
      }
      xhr.onerror = () => reject(new Error('Network error while uploading to Cloudinary.'))
      xhr.onabort = () => reject(Object.assign(new Error('Upload canceled.'), { canceled: true }))
      xhr.send(fd)
    })
    item.xhr = null

    item.status = 'registering'
    const reg: any = await $fetch('/api/admin/media/register', {
      method: 'POST',
      body: { accountId: sig.accountId, contentHash: item.hash, title: item.file.name.replace(/\.[^.]+$/, ''), result },
    })
    item.asset = reg.asset
    item.status = 'done'
    item.progress = 100
    emit('uploaded', reg.asset)
  } catch (e: any) {
    if (e?.canceled) { item.status = 'canceled'; item.xhr = null; return }
    fail(item, e?.data?.statusMessage || e?.message || 'Upload failed.')
  }
}

async function uploadAll() {
  for (const item of items.value) {
    if (item.status === 'queued' || item.status === 'error' || item.status === 'canceled') {
      if (item.kind) await upload(item)
    }
  }
}
function cancel(item: Item) { item.xhr?.abort() }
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
  done: 'Uploaded', duplicate: 'Already uploaded', error: 'Failed', canceled: 'Canceled',
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="loadError" class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{{ loadError }}</div>
    <div v-else-if="loaded && !usable.length" class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
      No active Cloudinary account. <NuxtLink to="/admin/media/accounts" class="font-semibold underline">Add or enable one</NuxtLink> to upload.
    </div>

    <!-- Destination -->
    <div class="grid gap-4 sm:grid-cols-2">
      <label class="block text-sm">Upload to account
        <select v-model="accountId" class="mt-1 w-full px-3 py-2" :disabled="busy || !usable.length">
          <option v-for="a in usable" :key="a.id" :value="a.id">
            {{ a.display_name }}{{ a.is_selected ? ' (default)' : '' }}{{ a.usage_status === 'critical' ? ' · critical usage' : a.usage_status === 'near_limit' ? ' · near limit' : '' }}
          </option>
        </select>
      </label>
      <label class="block text-sm">Folder
        <input v-model="folder" maxlength="120" class="mt-1 w-full px-3 py-2" placeholder="portfolio/projects" :disabled="busy">
      </label>
    </div>
    <p v-if="selectedAccount && selectedAccount.usage_status !== 'normal' && selectedAccount.usage_status !== 'unknown'" class="rounded-lg bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
      "{{ selectedAccount.display_name }}" is at {{ selectedAccount.usage_peak_percent?.toFixed(1) }}% of a quota. Uploads may fail; you can choose another account above.
    </p>

    <!-- Drop zone -->
    <label
      class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors"
      :class="dragging ? 'border-indigo-500 bg-indigo-50/60' : 'border-gray-300 bg-white hover:border-gray-400'"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <span class="text-sm font-semibold text-gray-900">Drop {{ accept === 'any' ? 'images or videos' : accept + 's' }} here, or click to choose</span>
      <span class="mt-1 text-xs text-gray-500">JPG · PNG · WebP · AVIF · GIF · MP4 · WebM. Size limits come from the selected account.</span>
      <input type="file" class="sr-only" :accept="acceptAttr" :multiple="multiple" @change="addFiles(($event.target as HTMLInputElement).files); ($event.target as HTMLInputElement).value = ''">
    </label>

    <!-- Queue -->
    <ul v-if="items.length" class="space-y-3">
      <li v-for="item in items" :key="item.id" class="flex gap-4 rounded-xl bg-white p-3 shadow-sm">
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
          <p class="text-xs text-gray-500">{{ item.kind || 'unsupported' }} · {{ mb(item.file.size) }}</p>

          <div v-if="['uploading', 'registering', 'done'].includes(item.status)" class="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" role="progressbar" :aria-valuenow="item.progress" aria-valuemin="0" aria-valuemax="100">
            <div class="h-full rounded-full bg-indigo-600 transition-[width] duration-300" :style="{ width: item.progress + '%' }" />
          </div>

          <p v-if="item.error" class="mt-2 text-xs text-red-700">{{ item.error }}</p>

          <div v-if="item.status === 'duplicate'" class="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span class="text-gray-600">This exact file is already on this account.</span>
            <button type="button" class="font-semibold text-indigo-600" @click="useExisting(item)">Use existing</button>
            <button type="button" class="font-semibold text-gray-700" @click="upload(item, true)">Upload anyway</button>
          </div>

          <div v-if="item.status === 'done' && item.asset" class="mt-2 flex items-center gap-2">
            <input :value="item.asset.secure_url" readonly class="min-w-0 flex-1 px-2 py-1 font-mono text-xs" @focus="($event.target as HTMLInputElement).select()">
            <button type="button" class="text-xs font-semibold text-indigo-600" @click="copy(item)">{{ item.copied ? 'Copied' : 'Copy URL' }}</button>
          </div>

          <div class="mt-2 flex gap-3 text-xs">
            <button v-if="item.status === 'uploading'" type="button" class="font-semibold text-gray-700" @click="cancel(item)">Cancel</button>
            <button v-if="(item.status === 'error' || item.status === 'canceled') && item.kind" type="button" class="font-semibold text-indigo-600" :disabled="!selectedAccount" @click="upload(item)">Retry</button>
            <button v-if="!['uploading', 'signing', 'registering', 'hashing'].includes(item.status)" type="button" class="text-gray-500 hover:text-gray-800" @click="remove(item)">Remove</button>
          </div>
        </div>
      </li>
    </ul>

    <div v-if="items.length" class="flex items-center gap-3">
      <button type="button" class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60" :disabled="busy || !selectedAccount" @click="uploadAll">
        {{ busy ? 'Uploading…' : 'Upload' }}
      </button>
      <button type="button" class="text-sm text-gray-600 hover:text-gray-900" :disabled="busy" @click="clearAll">Clear</button>
    </div>
  </div>
</template>
