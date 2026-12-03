<script setup lang="ts">
/**
 * Cloudinary accounts: add / test / monitor / select / disable.
 * Secrets are typed here once, sent over HTTPS to the server, encrypted there, and never returned.
 */
import { ref, reactive, computed, onMounted } from 'vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Cloudinary accounts — Console' })

type Metric = { usage: number | null; limit: number | null; used_percent: number | null } | null
type Account = {
  id: string; display_name: string; cloud_name: string; api_key_masked: string; has_secret: boolean
  default_folder: string | null; folder_mode: string | null; status: 'active' | 'disabled'; is_selected: boolean
  warn_threshold: number; critical_threshold: number
  usage: { plan: string | null; last_updated: string | null; storage: Metric; bandwidth: Metric; transformations: Metric; credits: Metric } | null
  usage_peak_percent: number | null; usage_status: 'normal' | 'near_limit' | 'critical' | 'unknown'
  last_usage_checked_at: string | null; last_test_ok: boolean | null; last_test_at: string | null; last_error: string | null
}

const accounts = ref<Account[]>([])
const loading = ref(true)
const pageError = ref('')
const busy = ref<Record<string, string>>({})
const notice = ref<{ type: 'ok' | 'err'; text: string } | null>(null)

const showAdd = ref(false)
const addForm = reactive({ display_name: '', cloud_name: '', api_key: '', api_secret: '', default_folder: 'portfolio' })
const adding = ref(false)

const editing = ref<string | null>(null)
const editForm = reactive({ display_name: '', default_folder: '', warn_threshold: 80, critical_threshold: 95, api_key: '', api_secret: '' })

function errText(e: any) {
  return e?.data?.statusMessage || e?.statusMessage || e?.message || 'Request failed.'
}
function flash(type: 'ok' | 'err', text: string) {
  notice.value = { type, text }
  setTimeout(() => { if (notice.value?.text === text) notice.value = null }, 6000)
}

async function load() {
  loading.value = true
  pageError.value = ''
  try {
    const res: any = await $fetch('/api/admin/cloudinary/accounts')
    accounts.value = res.accounts
  } catch (e) {
    pageError.value = errText(e)
  } finally {
    loading.value = false
  }
}

function replace(a: Account) {
  const i = accounts.value.findIndex(x => x.id === a.id)
  if (i >= 0) accounts.value[i] = a
}

async function addAccount() {
  adding.value = true
  try {
    const res: any = await $fetch('/api/admin/cloudinary/accounts', { method: 'POST', body: { ...addForm } })
    accounts.value.push(res.account)
    showAdd.value = false
    Object.assign(addForm, { display_name: '', cloud_name: '', api_key: '', default_folder: 'portfolio' })
    flash('ok', `Connected "${res.account.display_name}".`)
  } catch (e) {
    flash('err', errText(e))
  } finally {
    addForm.api_secret = '' // never keep the secret in memory longer than needed
    adding.value = false
  }
}

async function act(a: Account, kind: string, fn: () => Promise<void>) {
  busy.value = { ...busy.value, [a.id]: kind }
  try { await fn() } catch (e) { flash('err', errText(e)) } finally {
    const b = { ...busy.value }; delete b[a.id]; busy.value = b
  }
}

const test = (a: Account) => act(a, 'test', async () => {
  const res: any = await $fetch(`/api/admin/cloudinary/accounts/${a.id}/test`, { method: 'POST' })
  replace(res.account)
  res.ok ? flash('ok', `"${a.display_name}" credentials are valid.`) : flash('err', res.error)
})
const refreshUsage = (a: Account) => act(a, 'usage', async () => {
  const res: any = await $fetch(`/api/admin/cloudinary/accounts/${a.id}/usage`, { method: 'POST' })
  replace(res.account)
  if (res.cached) flash('ok', 'Usage was checked less than a minute ago; showing the cached result.')
})
const select = (a: Account) => act(a, 'select', async () => {
  await $fetch(`/api/admin/cloudinary/accounts/${a.id}/select`, { method: 'POST' })
  accounts.value.forEach(x => (x.is_selected = x.id === a.id))
  flash('ok', `"${a.display_name}" is now the default upload account.`)
})
const setStatus = (a: Account, status: 'active' | 'disabled') => act(a, 'status', async () => {
  const res: any = await $fetch(`/api/admin/cloudinary/accounts/${a.id}/status`, { method: 'POST', body: { status } })
  replace(res.account)
})
const removeCredentials = (a: Account) => {
  if (!confirm(`Remove the stored API secret for "${a.display_name}"?\n\nThe account will be disabled. Existing images and videos keep working. You can add the secret again later.`)) return
  return act(a, 'remove', async () => {
    const res: any = await $fetch(`/api/admin/cloudinary/accounts/${a.id}/status`, { method: 'POST', body: { status: 'disabled', remove_credentials: true } })
    replace(res.account)
  })
}

function startEdit(a: Account) {
  editing.value = a.id
  Object.assign(editForm, { display_name: a.display_name, default_folder: a.default_folder || '', warn_threshold: a.warn_threshold, critical_threshold: a.critical_threshold, api_key: '', api_secret: '' })
}
const saveEdit = (a: Account) => act(a, 'save', async () => {
  try {
    const res: any = await $fetch(`/api/admin/cloudinary/accounts/${a.id}`, { method: 'PUT', body: { ...editForm } })
    replace(res.account)
    editing.value = null
    flash('ok', 'Saved.')
  } finally {
    editForm.api_secret = ''
  }
})

function bytes(n: number | null | undefined) {
  if (n === null || n === undefined) return '—'
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0; let v = n
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++ }
  return `${v.toFixed(v < 10 && i ? 1 : 0)} ${u[i]}`
}
function when(iso: string | null) {
  return iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'Never'
}
function connection(a: Account) {
  if (!a.has_secret) return { label: 'No credentials', cls: 'bg-gray-100 text-gray-600' }
  if (a.status === 'disabled') return { label: 'Disabled', cls: 'bg-gray-100 text-gray-600' }
  if (a.last_test_ok === false) return { label: 'Failing', cls: 'bg-red-50 text-red-700' }
  return { label: 'Connected', cls: 'bg-emerald-50 text-emerald-700' }
}
const STATUS = {
  normal: { label: 'Normal', cls: 'bg-emerald-50 text-emerald-700' },
  near_limit: { label: 'Near limit', cls: 'bg-amber-50 text-amber-700' },
  critical: { label: 'Critical', cls: 'bg-red-50 text-red-700' },
  unknown: { label: 'Unknown', cls: 'bg-gray-100 text-gray-600' },
}
function metricRows(a: Account) {
  const u = a.usage
  if (!u) return []
  return [
    { label: 'Credits', m: u.credits, fmt: (n: number | null) => (n ?? '—').toString() },
    { label: 'Storage', m: u.storage, fmt: bytes },
    { label: 'Bandwidth', m: u.bandwidth, fmt: bytes },
    { label: 'Transformations', m: u.transformations, fmt: (n: number | null) => (n ?? '—').toLocaleString() },
  ].filter(r => r.m)
}
function barCls(a: Account, p: number | null) {
  if (p === null) return 'bg-gray-300'
  return p >= a.critical_threshold ? 'bg-red-500' : p >= a.warn_threshold ? 'bg-amber-500' : 'bg-emerald-500'
}

const activeCount = computed(() => accounts.value.filter(a => a.status === 'active' && a.has_secret).length)
onMounted(load)
</script>

<template>
  <div class="mx-auto max-w-6xl">
    <div class="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-bold text-gray-900">Cloudinary accounts</h1>
        <p class="mt-1 max-w-2xl text-sm text-gray-500">
          Each account is a separate upload destination with its own quota. Usage is never combined, and the default
          account only changes when you choose it.
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink v-if="activeCount" to="/admin/media?upload=1" class="btn-sec px-5 py-2.5 text-sm font-semibold">Upload media</NuxtLink>
        <button class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700" @click="showAdd = !showAdd">
          {{ showAdd ? 'Cancel' : 'Add account' }}
        </button>
      </div>
    </div>

    <p v-if="activeCount" class="mb-6 rounded-lg bg-white px-4 py-3 text-sm text-gray-600 shadow-sm">
      Ready to upload. Use <NuxtLink to="/admin/media?upload=1" class="font-semibold text-indigo-600">Media library → Upload</NuxtLink>,
      or the <span class="font-semibold">Upload</span> / <span class="font-semibold">Choose from library</span> buttons next to every image and video field
      in Projects, Achievements, Timeline and Gallery.
    </p>

    <div v-if="notice" class="mb-6 rounded-lg px-4 py-3 text-sm" :class="notice.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-800'" role="status">
      {{ notice.text }}
    </div>

    <!-- Add -->
    <form v-if="showAdd" class="mb-8 rounded-xl bg-white p-6 shadow-sm" autocomplete="off" @submit.prevent="addAccount">
      <h2 class="mb-1 text-lg font-semibold text-gray-900">Connect a Cloudinary account</h2>
      <p class="mb-5 text-sm text-gray-500">
        Find these in Cloudinary → Settings → API Keys. The secret is verified, encrypted on the server, and never shown again.
      </p>
      <div class="grid gap-4 md:grid-cols-2">
        <label class="block text-sm">Display name
          <input v-model="addForm.display_name" required maxlength="80" class="mt-1 w-full px-3 py-2" placeholder="e.g. Main account">
        </label>
        <label class="block text-sm">Cloud name
          <input v-model="addForm.cloud_name" required maxlength="80" class="mt-1 w-full px-3 py-2" autocomplete="off" spellcheck="false">
        </label>
        <label class="block text-sm">API key
          <input v-model="addForm.api_key" required inputmode="numeric" maxlength="64" class="mt-1 w-full px-3 py-2" autocomplete="off" spellcheck="false">
        </label>
        <label class="block text-sm">API secret
          <input v-model="addForm.api_secret" required type="password" maxlength="128" class="mt-1 w-full px-3 py-2" autocomplete="new-password" spellcheck="false">
        </label>
        <label class="block text-sm md:col-span-2">Default upload folder <span class="text-gray-400">(optional)</span>
          <input v-model="addForm.default_folder" maxlength="120" class="mt-1 w-full px-3 py-2" placeholder="portfolio">
        </label>
      </div>
      <div class="mt-5 flex items-center gap-3">
        <button type="submit" :disabled="adding" class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
          {{ adding ? 'Verifying…' : 'Verify & save' }}
        </button>
        <span class="text-xs text-gray-500">Uses 3 Admin API requests (ping, settings, usage).</span>
      </div>
    </form>

    <div v-if="loading" class="py-16 text-center text-sm text-gray-500">Loading accounts…</div>
    <div v-else-if="pageError" class="rounded-xl bg-amber-50 p-6 text-sm text-amber-900">
      <p class="font-semibold">Accounts are unavailable</p>
      <p class="mt-1">{{ pageError }}</p>
    </div>
    <div v-else-if="!accounts.length" class="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
      <p class="font-semibold text-gray-900">No Cloudinary accounts yet</p>
      <p class="mt-1 text-sm text-gray-500">Add your first account to start uploading directly from Admin.</p>
    </div>

    <!-- Accounts -->
    <div v-else class="space-y-5">
      <p v-if="!activeCount" class="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">No account is currently able to accept uploads.</p>

      <article v-for="a in accounts" :key="a.id" class="rounded-xl bg-white p-6 shadow-sm" :class="a.is_selected && 'ring-2 ring-indigo-500/40'">
        <header class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-lg font-semibold text-gray-900">{{ a.display_name }}</h2>
              <span v-if="a.is_selected" class="rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white">Default</span>
              <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" :class="connection(a).cls">{{ connection(a).label }}</span>
              <span class="rounded-full px-2.5 py-0.5 text-xs font-semibold" :class="STATUS[a.usage_status].cls">
                {{ STATUS[a.usage_status].label }}<template v-if="a.usage_peak_percent !== null"> · {{ a.usage_peak_percent.toFixed(1) }}%</template>
              </span>
            </div>
            <p class="mt-1 font-mono text-xs text-gray-500">
              {{ a.cloud_name }} · key {{ a.api_key_masked }} · folder {{ a.default_folder || '—' }} · {{ a.folder_mode ? a.folder_mode + ' folders' : 'folder mode unknown' }}
              <template v-if="a.usage?.plan"> · {{ a.usage.plan }} plan</template>
            </p>
          </div>
          <div class="flex flex-wrap gap-2 text-sm">
            <button class="btn-sec" :disabled="!!busy[a.id] || !a.has_secret" @click="refreshUsage(a)">{{ busy[a.id] === 'usage' ? 'Checking…' : 'Check usage' }}</button>
            <button class="btn-sec" :disabled="!!busy[a.id] || !a.has_secret" @click="test(a)">{{ busy[a.id] === 'test' ? 'Testing…' : 'Test' }}</button>
            <button v-if="!a.is_selected && a.status === 'active' && a.has_secret" class="btn-sec" :disabled="!!busy[a.id]" @click="select(a)">Make default</button>
            <button class="btn-sec" @click="editing === a.id ? (editing = null) : startEdit(a)">{{ editing === a.id ? 'Close' : 'Edit' }}</button>
          </div>
        </header>

        <!-- Usage -->
        <div v-if="metricRows(a).length" class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div v-for="r in metricRows(a)" :key="r.label">
            <div class="flex justify-between text-xs text-gray-500">
              <span>{{ r.label }}</span>
              <span>{{ r.m?.used_percent !== null && r.m?.used_percent !== undefined ? r.m.used_percent.toFixed(1) + '%' : '' }}</span>
            </div>
            <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-100">
              <div class="h-full rounded-full" :class="barCls(a, r.m?.used_percent ?? null)" :style="{ width: Math.min(r.m?.used_percent ?? 0, 100) + '%' }" />
            </div>
            <p class="mt-1 text-xs text-gray-700">{{ r.fmt(r.m?.usage ?? null) }}<template v-if="r.m?.limit"> of {{ r.fmt(r.m.limit) }}</template></p>
          </div>
        </div>
        <p v-else class="mt-5 text-sm text-gray-500">No usage data yet. Use "Check usage".</p>

        <p class="mt-4 text-xs text-gray-500">
          Last usage check: {{ when(a.last_usage_checked_at) }}<template v-if="a.usage?.last_updated"> (Cloudinary data as of {{ a.usage.last_updated }})</template>
          · Last test: {{ when(a.last_test_at) }} · Warn at {{ a.warn_threshold }}% / critical at {{ a.critical_threshold }}%
        </p>
        <p v-if="a.last_error" class="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{{ a.last_error }}</p>

        <!-- Edit -->
        <form v-if="editing === a.id" class="mt-5 border-t border-gray-200 pt-5" autocomplete="off" @submit.prevent="saveEdit(a)">
          <div class="grid gap-4 md:grid-cols-4">
            <label class="block text-sm md:col-span-2">Display name <input v-model="editForm.display_name" maxlength="80" class="mt-1 w-full px-3 py-2"></label>
            <label class="block text-sm md:col-span-2">Default folder <input v-model="editForm.default_folder" maxlength="120" class="mt-1 w-full px-3 py-2"></label>
            <label class="block text-sm">Warning % <input v-model.number="editForm.warn_threshold" type="number" min="1" max="99" class="mt-1 w-full px-3 py-2"></label>
            <label class="block text-sm">Critical % <input v-model.number="editForm.critical_threshold" type="number" min="2" max="100" class="mt-1 w-full px-3 py-2"></label>
            <label class="block text-sm">New API key <span class="text-gray-400">(optional)</span><input v-model="editForm.api_key" inputmode="numeric" class="mt-1 w-full px-3 py-2" autocomplete="off"></label>
            <label class="block text-sm">Rotate API secret <span class="text-gray-400">(optional)</span><input v-model="editForm.api_secret" type="password" class="mt-1 w-full px-3 py-2" autocomplete="new-password"></label>
          </div>
          <div class="mt-5 flex flex-wrap items-center justify-between gap-3">
            <button type="submit" :disabled="!!busy[a.id]" class="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
              {{ busy[a.id] === 'save' ? 'Saving…' : 'Save changes' }}
            </button>
            <div class="flex flex-wrap gap-2 text-sm">
              <button v-if="a.status === 'active'" type="button" class="btn-sec" :disabled="!!busy[a.id]" @click="setStatus(a, 'disabled')">Disable uploads</button>
              <button v-else-if="a.has_secret" type="button" class="btn-sec" :disabled="!!busy[a.id]" @click="setStatus(a, 'active')">Enable uploads</button>
              <button v-if="a.has_secret" type="button" class="btn-sec text-red-700" :disabled="!!busy[a.id]" @click="removeCredentials(a)">Remove credentials</button>
            </div>
          </div>
          <p class="mt-3 text-xs text-gray-500">Disabling or removing credentials never deletes media. Existing URLs keep working.</p>
        </form>
      </article>
    </div>
  </div>
</template>

<style scoped>
.btn-sec {
  border: 1px solid #E2DED6;
  border-radius: 999px;
  padding: 0.4rem 0.9rem;
  background: #fff;
  color: #34363D;
  transition: border-color 0.2s ease, background-color 0.2s ease;
}
.btn-sec:hover:not(:disabled) { border-color: #16181F; }
.btn-sec:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
