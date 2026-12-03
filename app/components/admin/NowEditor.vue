<script setup lang="ts">
/**
 * Editor for the Home page "What I'm doing now" section (lives on the Admin dashboard).
 * Saved as one JSON file in private Supabase Storage via /api/admin/now; no database table.
 */
import { computed, onMounted, reactive, ref } from 'vue'
import MediaField from '~/components/admin/MediaField.vue'
import { errMessage } from '~/utils/admin'
import { videoPoster } from '~/utils/cloudinary'

const { show } = useToast()

const form = reactive({
  title: '',
  description: '',
  mediaKind: 'none' as 'none' | 'image' | 'video',
  image: '',
  video: '',
  poster: '',
  published: true,
})
const updatedAt = ref<string | null>(null)
const exists = ref(false)
const loading = ref(true)
const saving = ref(false)
const loadError = ref('')
const error = ref('')

function fill(now: any) {
  exists.value = !!now
  if (!now) return
  form.title = now.title ?? ''
  form.description = now.description ?? ''
  form.published = now.published !== false
  form.mediaKind = now.media?.type === 'image' || now.media?.type === 'video' ? now.media.type : 'none'
  form.image = now.media?.type === 'image' ? now.media.src : ''
  form.video = now.media?.type === 'video' ? now.media.src : ''
  form.poster = now.media?.type === 'video' ? (now.media.poster || '') : ''
  updatedAt.value = now.updated_at ?? null
}

onMounted(async () => {
  try {
    const res = await $fetch<{ now: any }>('/api/admin/now')
    fill(res.now)
  } catch (e) {
    loadError.value = errMessage(e, 'Could not load the current activity.')
  } finally {
    loading.value = false
  }
})

const updatedLabel = computed(() => updatedAt.value
  ? new Date(updatedAt.value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  : '')

async function save() {
  error.value = ''
  if (!form.title.trim()) { error.value = 'Add an activity title.'; return }
  if (form.mediaKind === 'image' && !form.image) { error.value = 'Choose an image, or set Media to “None”.'; return }
  if (form.mediaKind === 'video' && !form.video) { error.value = 'Choose a video, or set Media to “None”.'; return }
  saving.value = true
  try {
    const media = form.mediaKind === 'image'
      ? { type: 'image', src: form.image }
      : form.mediaKind === 'video'
        ? { type: 'video', src: form.video, poster: form.poster || videoPoster(form.video) || null }
        : null
    const res = await $fetch<{ now: any }>('/api/admin/now', {
      method: 'PUT',
      body: { title: form.title.trim(), description: form.description.trim(), media, published: form.published },
    })
    fill(res.now)
    show('success', form.published ? 'Saved. The Home page shows it within about 30 seconds.' : 'Saved as hidden.')
  } catch (e) {
    error.value = errMessage(e, 'Could not save the activity.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="mb-10 rounded-xl border border-gray-200 bg-white p-6 shadow-sm" aria-labelledby="now-editor-title">
    <div class="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="now-editor-title" class="text-lg font-bold text-gray-900">What I'm doing now</h2>
        <p class="mt-1 text-sm text-gray-500">Shown on the Home page. Text only, or with one image or video.</p>
      </div>
      <span
        v-if="exists"
        class="rounded-full px-3 py-1 text-xs font-medium"
        :class="form.published ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'"
      >{{ form.published ? 'Visible on Home' : 'Hidden' }}<template v-if="updatedLabel"> · updated {{ updatedLabel }}</template></span>
    </div>

    <div v-if="loading" class="py-8 text-center text-sm text-gray-500">Loading…</div>
    <p v-else-if="loadError" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ loadError }}</p>

    <form v-else class="space-y-5" @submit.prevent="save">
      <div>
        <label class="block text-sm font-medium text-gray-700" for="now-title">Activity <span class="text-red-600">*</span></label>
        <input id="now-title" v-model="form.title" maxlength="120" class="mt-1 w-full px-3 py-2" placeholder="e.g. Building a RAG assistant for my portfolio">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="now-desc">Short description</label>
        <textarea id="now-desc" v-model="form.description" maxlength="800" rows="3" class="mt-1 w-full px-3 py-2" placeholder="A sentence or two about what you're working on or learning." />
        <p class="mt-1 text-right text-xs text-gray-400">{{ form.description.length }} / 800</p>
      </div>

      <fieldset>
        <legend class="text-sm font-medium text-gray-700">Media</legend>
        <div class="mt-2 flex flex-wrap gap-4 text-sm text-gray-700">
          <label class="flex items-center gap-2"><input v-model="form.mediaKind" type="radio" value="none"> None (text only)</label>
          <label class="flex items-center gap-2"><input v-model="form.mediaKind" type="radio" value="image"> Image</label>
          <label class="flex items-center gap-2"><input v-model="form.mediaKind" type="radio" value="video"> Video</label>
        </div>
      </fieldset>

      <MediaField v-if="form.mediaKind === 'image'" v-model="form.image" label="Image" accept="image" folder="portfolio/now" :tags="['now']" required />
      <template v-if="form.mediaKind === 'video'">
        <MediaField v-model="form.video" label="Video" accept="video" folder="portfolio/now" :tags="['now']" required />
        <MediaField v-model="form.poster" label="Video poster (optional)" accept="image" folder="portfolio/now" :tags="['now']" hint="Leave empty to use the video's first frame." />
      </template>

      <label class="flex items-center gap-2 text-sm text-gray-700"><input v-model="form.published" type="checkbox"> Show on the Home page</label>

      <p v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ error }}</p>

      <div class="flex justify-end border-t border-gray-200 pt-4">
        <button type="submit" :disabled="saving" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
          {{ saving ? 'Saving…' : exists ? 'Save changes' : 'Save activity' }}
        </button>
      </div>
    </form>
  </section>
</template>
