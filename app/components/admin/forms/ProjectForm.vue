<script setup lang="ts">
/** Create/edit form for `projects`. Field names and API payload are unchanged. */
import { reactive, ref, watch } from 'vue'
import MediaField from '~/components/admin/MediaField.vue'
import { errMessage, savedMessage, splitList } from '~/utils/admin'

const props = defineProps<{ initial?: any; mode: 'create' | 'edit' }>()
const { show } = useToast()
const router = useRouter()

const form = reactive({
  id: props.initial?.id ?? '',
  title: props.initial?.title ?? '',
  short: props.initial?.short ?? '',
  long: props.initial?.long ?? '',
  techString: (props.initial?.tech || []).join(', '),
  demo: props.initial?.demo ?? '',
  repo: props.initial?.repo ?? '',
  image: props.initial?.image ?? '',
  published: props.initial?.published ?? true,
  started_at: props.initial?.started_at ?? '',
  ended_at: (props.initial?.ended_at ?? null) as string | null,
  ongoing: props.initial?.ongoing ?? (props.mode === 'create'),
})
watch(() => form.ongoing, v => { if (v) form.ended_at = null })

const saving = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (!form.ongoing && form.ended_at && form.started_at && form.ended_at < form.started_at) {
    error.value = 'End date is before the start date.'
    return
  }
  saving.value = true
  try {
    const body = { ...form, tech: splitList(form.techString) }
    const res = props.mode === 'create'
      ? await $fetch('/api/admin/projects/create', { method: 'POST', body })
      : await $fetch('/api/admin/projects/update', { method: 'PUT', body })
    show('success', savedMessage('Project', res))
    router.push('/admin/projects')
  } catch (e) {
    error.value = errMessage(e, 'Could not save the project.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-6 rounded-xl bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div>
      <label class="block text-sm font-medium text-gray-700" for="p-title">Title <span class="text-red-600">*</span></label>
      <input id="p-title" v-model="form.title" required maxlength="200" class="mt-1 w-full px-3 py-2" placeholder="e.g. Portfolio website">
    </div>

    <div class="grid gap-4 sm:grid-cols-3">
      <div>
        <label class="block text-sm font-medium text-gray-700" for="p-start">Started <span class="text-red-600">*</span></label>
        <input id="p-start" v-model="form.started_at" type="date" required class="mt-1 w-full px-3 py-2">
      </div>
      <label class="flex items-center gap-2 pt-6 text-sm text-gray-700"><input v-model="form.ongoing" type="checkbox"> Ongoing</label>
      <div v-if="!form.ongoing">
        <label class="block text-sm font-medium text-gray-700" for="p-end">Ended <span class="text-red-600">*</span></label>
        <input id="p-end" v-model="form.ended_at" type="date" required class="mt-1 w-full px-3 py-2">
      </div>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="p-short">Short description (card) <span class="text-red-600">*</span></label>
      <textarea id="p-short" v-model="form.short" rows="2" required class="mt-1 w-full px-3 py-2" placeholder="One or two sentences shown on project cards" />
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="p-long">Full description <span class="text-red-600">*</span></label>
      <textarea id="p-long" v-model="form.long" rows="8" required class="mt-1 w-full px-3 py-2 font-mono text-sm" placeholder="<p>What it does, how you built it, what you learned…</p>" />
      <p class="mt-1 text-xs text-gray-500">HTML is allowed (paragraphs, lists, links).</p>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="p-tech">Tech stack</label>
      <input id="p-tech" v-model="form.techString" class="mt-1 w-full px-3 py-2" placeholder="Vue, Nuxt, Tailwind CSS">
      <p class="mt-1 text-xs text-gray-500">Comma separated.</p>
    </div>

    <MediaField v-model="form.image" label="Cover image" accept="image" folder="portfolio/projects" :tags="['projects']" hint="Shown on project cards and the Work page." />

    <div class="grid gap-4 sm:grid-cols-2">
      <div>
        <label class="block text-sm font-medium text-gray-700" for="p-demo">Live demo URL</label>
        <input id="p-demo" v-model="form.demo" type="url" class="mt-1 w-full px-3 py-2" placeholder="https://…">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="p-repo">Repository URL</label>
        <input id="p-repo" v-model="form.repo" type="url" class="mt-1 w-full px-3 py-2" placeholder="https://github.com/…">
      </div>
    </div>

    <label class="flex items-center gap-2 text-sm text-gray-700"><input v-model="form.published" type="checkbox"> Published (visible on the site)</label>

    <p v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ error }}</p>

    <div class="flex justify-end gap-3 border-t border-gray-200 pt-5">
      <NuxtLink to="/admin/projects" class="rounded-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900">Cancel</NuxtLink>
      <button type="submit" :disabled="saving" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {{ saving ? 'Saving…' : mode === 'create' ? 'Create project' : 'Save changes' }}
      </button>
    </div>
  </form>
</template>
