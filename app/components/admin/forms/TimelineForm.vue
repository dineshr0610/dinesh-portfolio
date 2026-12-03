<script setup lang="ts">
/** Create/edit form for `timeline`. Exposes the existing `media` jsonb column ({type, src, poster}). */
import { reactive, ref } from 'vue'
import MediaField from '~/components/admin/MediaField.vue'
import { errMessage, savedMessage, splitList } from '~/utils/admin'

const props = defineProps<{ initial?: any; mode: 'create' | 'edit' }>()
const { show } = useToast()
const router = useRouter()

const init = props.initial || {}
const form = reactive({
  title: init.title ?? '',
  subtitle: init.subtitle ?? '',
  description: init.description ?? '',
  date: init.date ?? '',
  image: init.image ?? '',
  media_type: (init.media?.type as string) || 'none',
  media_src: init.media?.src ?? '',
  media_poster: init.media?.poster ?? '',
  tags: Array.isArray(init.tags) ? init.tags.join(', ') : '',
  published: init.published ?? true,
})

const saving = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (form.media_type !== 'none' && !form.media_src) {
    error.value = 'Media is set but has no file. Upload one, pick from the library, or set it to None.'
    return
  }
  saving.value = true
  try {
    const body: Record<string, unknown> = {
      title: form.title,
      subtitle: form.subtitle || null,
      description: form.description,
      date: form.date,
      image: form.image || null,
      media: form.media_type === 'none' ? null : { ...(init.media || {}), type: form.media_type, src: form.media_src, poster: form.media_type === 'video' ? (form.media_poster || null) : null },
      tags: splitList(form.tags),
      published: form.published,
    }
    if (props.mode === 'edit') { body.id = init.id; body.order_index = init.order_index }
    const res = props.mode === 'create'
      ? await $fetch('/api/admin/timeline/create', { method: 'POST', body })
      : await $fetch('/api/admin/timeline/update', { method: 'PUT', body })
    show('success', savedMessage('Timeline entry', res))
    router.push('/admin/timeline')
  } catch (e) {
    error.value = errMessage(e, 'Could not save the timeline entry.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-6 rounded-xl bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div class="grid gap-4 sm:grid-cols-3">
      <div class="sm:col-span-2">
        <label class="block text-sm font-medium text-gray-700" for="t-title">Title <span class="text-red-600">*</span></label>
        <input id="t-title" v-model="form.title" required maxlength="200" class="mt-1 w-full px-3 py-2" placeholder="e.g. Joined SSN College of Engineering">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="t-date">Date <span class="text-red-600">*</span></label>
        <input id="t-date" v-model="form.date" type="date" required class="mt-1 w-full px-3 py-2">
      </div>
    </div>
    <div>
      <label class="block text-sm font-medium text-gray-700" for="t-sub">Subtitle</label>
      <input id="t-sub" v-model="form.subtitle" maxlength="200" class="mt-1 w-full px-3 py-2" placeholder="e.g. M.Tech (Integrated) CSE">
    </div>
    <div>
      <label class="block text-sm font-medium text-gray-700" for="t-desc">Description <span class="text-red-600">*</span></label>
      <textarea id="t-desc" v-model="form.description" rows="6" required class="mt-1 w-full px-3 py-2" />
      <p class="mt-1 text-xs text-gray-500">HTML is allowed.</p>
    </div>

    <MediaField v-model="form.image" label="Image" accept="image" folder="portfolio/timeline" :tags="['timeline']" hint="Shown next to the milestone." />

    <fieldset class="rounded-xl border border-gray-200 bg-gray-50 p-4">
      <legend class="px-1 text-sm font-semibold text-gray-900">Featured media (optional)</legend>
      <p class="mb-3 text-xs text-gray-500">Overrides the image above on the Journey page. Use a video for a playable clip.</p>
      <div class="flex flex-wrap gap-4 text-sm">
        <label v-for="t in ['none', 'image', 'video']" :key="t" class="flex items-center gap-2 capitalize"><input v-model="form.media_type" type="radio" :value="t"> {{ t }}</label>
      </div>
      <div v-if="form.media_type !== 'none'" class="mt-4 space-y-4">
        <MediaField v-model="form.media_src" :label="form.media_type === 'video' ? 'Video' : 'Image'" :accept="form.media_type as any" folder="portfolio/timeline" :tags="['timeline']" required />
        <MediaField v-if="form.media_type === 'video'" v-model="form.media_poster" label="Video poster (optional)" accept="image" folder="portfolio/timeline" :tags="['timeline']" />
      </div>
    </fieldset>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="t-tags">Tags</label>
      <input id="t-tags" v-model="form.tags" class="mt-1 w-full px-3 py-2" placeholder="education, milestone">
      <p class="mt-1 text-xs text-gray-500">Comma separated.</p>
    </div>

    <label class="flex items-center gap-2 text-sm text-gray-700"><input v-model="form.published" type="checkbox"> Published (visible on the site)</label>

    <p v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ error }}</p>

    <div class="flex justify-end gap-3 border-t border-gray-200 pt-5">
      <NuxtLink to="/admin/timeline" class="rounded-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900">Cancel</NuxtLink>
      <button type="submit" :disabled="saving" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {{ saving ? 'Saving…' : mode === 'create' ? 'Create entry' : 'Save changes' }}
      </button>
    </div>
  </form>
</template>
