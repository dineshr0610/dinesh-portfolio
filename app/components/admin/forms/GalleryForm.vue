<script setup lang="ts">
/** Create/edit form for `gallery`. The type (image/video) follows the uploaded or chosen file. */
import { reactive, ref } from 'vue'
import MediaField from '~/components/admin/MediaField.vue'
import { errMessage, savedMessage, splitList } from '~/utils/admin'
import { videoPoster } from '~/utils/cloudinary'

const props = defineProps<{ initial?: any; mode: 'create' | 'edit' }>()
const { show } = useToast()
const router = useRouter()

const init = props.initial || {}
const today = new Date().toISOString().split('T')[0]
const form = reactive({
  title: init.title ?? '',
  description: init.description ?? '',
  type: (init.type as 'image' | 'video') ?? 'image',
  src: init.src ?? '',
  poster: init.poster ?? '',
  tags: Array.isArray(init.tags) ? init.tags.join(', ') : (init.tags || ''),
  published: init.published ?? true,
  published_at: init.published_at ? String(init.published_at).split('T')[0] : (props.mode === 'create' ? today : ''),
})

const saving = ref(false)
const error = ref('')

function onAsset(asset: any) {
  if (asset?.resource_type === 'image' || asset?.resource_type === 'video') form.type = asset.resource_type
  if (form.type === 'video' && !form.poster) form.poster = videoPoster(asset?.secure_url) || ''
  if (!form.title && asset?.title) form.title = asset.title
}
function useFrame() { form.poster = videoPoster(form.src) || form.poster }

async function submit() {
  error.value = ''
  if (!form.src) { error.value = 'Add the image or video first.'; return }
  saving.value = true
  try {
    const body: Record<string, unknown> = {
      title: form.title,
      description: form.description || null,
      type: form.type,
      src: form.src,
      poster: form.type === 'video' ? (form.poster || null) : null,
      tags: splitList(form.tags),
      published: form.published,
      published_at: form.published_at || null,
    }
    if (props.mode === 'edit') { body.id = init.id; body.order_index = init.order_index }
    const res = props.mode === 'create'
      ? await $fetch('/api/admin/gallery/create', { method: 'POST', body })
      : await $fetch('/api/admin/gallery/update', { method: 'PUT', body })
    show('success', savedMessage('Gallery item', res))
    router.push('/admin/gallery')
  } catch (e) {
    error.value = errMessage(e, 'Could not save the gallery item.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-6 rounded-xl bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div class="flex flex-wrap gap-4 text-sm">
      <span class="font-medium text-gray-700">Type:</span>
      <label class="flex items-center gap-2"><input v-model="form.type" type="radio" value="image"> Image</label>
      <label class="flex items-center gap-2"><input v-model="form.type" type="radio" value="video"> Video</label>
    </div>

    <MediaField v-model="form.src" :label="form.type === 'video' ? 'Video' : 'Image'" :accept="form.type" folder="portfolio/gallery" :tags="['gallery']" required @asset="onAsset" />

    <div v-if="form.type === 'video'">
      <MediaField v-model="form.poster" label="Poster (cover image)" accept="image" folder="portfolio/gallery" :tags="['gallery']" hint="Shown in the grid before the video plays." />
      <button v-if="form.src && form.src.includes('/video/upload/')" type="button" class="mt-2 text-xs font-semibold text-indigo-600" @click="useFrame">Use the video's first frame as poster</button>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="g-title">Title <span class="text-red-600">*</span></label>
      <input id="g-title" v-model="form.title" required maxlength="200" class="mt-1 w-full px-3 py-2">
    </div>
    <div>
      <label class="block text-sm font-medium text-gray-700" for="g-desc">Description</label>
      <textarea id="g-desc" v-model="form.description" rows="3" class="mt-1 w-full px-3 py-2" placeholder="The story behind this photo or clip" />
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <div>
        <label class="block text-sm font-medium text-gray-700" for="g-date">Date</label>
        <input id="g-date" v-model="form.published_at" type="date" :required="form.published" class="mt-1 w-full px-3 py-2">
        <p class="mt-1 text-xs text-gray-500">The gallery is sorted newest first by this date.</p>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="g-tags">Tags</label>
        <input id="g-tags" v-model="form.tags" class="mt-1 w-full px-3 py-2" placeholder="event, campus, travel">
      </div>
    </div>

    <label class="flex items-center gap-2 text-sm text-gray-700"><input v-model="form.published" type="checkbox"> Published (visible on the site)</label>

    <p v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ error }}</p>

    <div class="flex justify-end gap-3 border-t border-gray-200 pt-5">
      <NuxtLink to="/admin/gallery" class="rounded-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900">Cancel</NuxtLink>
      <button type="submit" :disabled="saving" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {{ saving ? 'Saving…' : mode === 'create' ? 'Add to gallery' : 'Save changes' }}
      </button>
    </div>
  </form>
</template>
