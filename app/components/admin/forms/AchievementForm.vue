<script setup lang="ts">
/** Create/edit form for `achievements`. Payload shape is unchanged (media jsonb = {type, src, poster}). */
import { reactive, ref, computed } from 'vue'
import MediaField from '~/components/admin/MediaField.vue'
import { errMessage, savedMessage, splitList } from '~/utils/admin'

const props = defineProps<{ initial?: any; mode: 'create' | 'edit' }>()
const { show } = useToast()
const router = useRouter()

const BASE_TYPES = ['certificate', 'award', 'hackathon', 'competition', 'other']
const init = props.initial || {}
const form = reactive({
  title: init.title ?? '',
  short: init.short ?? '',
  long: init.long ?? '',
  type: init.type ?? 'certificate',
  achieved_at: init.achieved_at ?? '',
  image_url: init.image_url ?? '',
  link_url: init.link_url ?? '',
  media_type: (init.media?.type as string) || 'none',
  media_src: init.media?.src ?? '',
  media_poster: init.media?.poster ?? '',
  tags_input: Array.isArray(init.tags) ? init.tags.join(', ') : '',
  published: init.published ?? true,
})
// Keep any type already stored in the database selectable, even if it isn't in the base list
const types = computed(() => (BASE_TYPES.includes(form.type) ? BASE_TYPES : [...BASE_TYPES, form.type]))

const saving = ref(false)
const error = ref('')

function onMediaPicked(asset: any) {
  if (asset?.resource_type === 'image' || asset?.resource_type === 'video') form.media_type = asset.resource_type
}

async function submit() {
  error.value = ''
  if (form.media_type !== 'none' && !form.media_src) {
    error.value = 'Attached media is set but has no file. Upload one, pick from the library, or set it to None.'
    return
  }
  saving.value = true
  try {
    const body = {
      ...(props.mode === 'edit' ? { id: init.id } : {}),
      title: form.title,
      short: form.short,
      long: form.long,
      type: form.type,
      achieved_at: form.achieved_at,
      image_url: form.image_url || null,
      link_url: form.link_url || null,
      published: form.published,
      tags: splitList(form.tags_input),
      // Preserve any extra keys already stored in media
      media: form.media_type === 'none' ? null : { ...(init.media || {}), type: form.media_type, src: form.media_src, poster: form.media_type === 'video' ? (form.media_poster || null) : null },
    }
    const res = props.mode === 'create'
      ? await $fetch('/api/admin/achievements/create', { method: 'POST', body })
      : await $fetch('/api/admin/achievements/update', { method: 'PUT', body })
    show('success', savedMessage('Achievement', res))
    router.push('/admin/achievements')
  } catch (e) {
    error.value = errMessage(e, 'Could not save the achievement.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-6 rounded-xl bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div class="grid gap-4 sm:grid-cols-2">
      <div class="sm:col-span-2">
        <label class="block text-sm font-medium text-gray-700" for="a-title">Title <span class="text-red-600">*</span></label>
        <input id="a-title" v-model="form.title" required maxlength="200" class="mt-1 w-full px-3 py-2" placeholder="e.g. Smart India Hackathon — Finalist">
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="a-type">Type <span class="text-red-600">*</span></label>
        <select id="a-type" v-model="form.type" required class="mt-1 w-full px-3 py-2 capitalize">
          <option v-for="t in types" :key="t" :value="t">{{ t }}</option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="a-date">Date <span class="text-red-600">*</span></label>
        <input id="a-date" v-model="form.achieved_at" type="date" required class="mt-1 w-full px-3 py-2">
      </div>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="a-short">Short description (card) <span class="text-red-600">*</span></label>
      <textarea id="a-short" v-model="form.short" rows="3" required class="mt-1 w-full px-3 py-2" />
    </div>
    <div>
      <label class="block text-sm font-medium text-gray-700" for="a-long">Full story</label>
      <textarea id="a-long" v-model="form.long" rows="6" class="mt-1 w-full px-3 py-2 font-mono text-sm" placeholder="What it was, what you did, what you learned…" />
      <p class="mt-1 text-xs text-gray-500">Markdown is supported.</p>
    </div>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="a-link">Link (credential, article, certificate page)</label>
      <input id="a-link" v-model="form.link_url" type="url" class="mt-1 w-full px-3 py-2 font-mono text-xs" placeholder="https://…">
    </div>

    <MediaField v-model="form.image_url" label="Certificate / cover image" accept="image" folder="portfolio/achievements" :tags="['achievements']" hint="Shown on the achievement card." />

    <fieldset class="rounded-xl border border-gray-200 bg-gray-50 p-4">
      <legend class="px-1 text-sm font-semibold text-gray-900">Attached media (photo or video)</legend>
      <div class="flex flex-wrap gap-4 text-sm">
        <label v-for="t in ['none', 'image', 'video']" :key="t" class="flex items-center gap-2 capitalize"><input v-model="form.media_type" type="radio" :value="t"> {{ t }}</label>
      </div>
      <div v-if="form.media_type !== 'none'" class="mt-4 space-y-4">
        <MediaField v-model="form.media_src" :label="form.media_type === 'video' ? 'Video' : 'Image'" :accept="form.media_type as any" folder="portfolio/achievements" :tags="['achievements']" required @asset="onMediaPicked" />
        <MediaField v-if="form.media_type === 'video'" v-model="form.media_poster" label="Video poster (optional)" accept="image" folder="portfolio/achievements" :tags="['achievements']" hint="Still image shown before the video plays." />
      </div>
    </fieldset>

    <div>
      <label class="block text-sm font-medium text-gray-700" for="a-tags">Tags</label>
      <input id="a-tags" v-model="form.tags_input" class="mt-1 w-full px-3 py-2" placeholder="winner, ai, hackathon">
      <p class="mt-1 text-xs text-gray-500">Comma separated.</p>
    </div>

    <label class="flex items-center gap-2 text-sm text-gray-700"><input v-model="form.published" type="checkbox"> Published (visible on the site)</label>

    <p v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ error }}</p>

    <div class="flex justify-end gap-3 border-t border-gray-200 pt-5">
      <NuxtLink to="/admin/achievements" class="rounded-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900">Cancel</NuxtLink>
      <button type="submit" :disabled="saving" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {{ saving ? 'Saving…' : mode === 'create' ? 'Create achievement' : 'Save changes' }}
      </button>
    </div>
  </form>
</template>
