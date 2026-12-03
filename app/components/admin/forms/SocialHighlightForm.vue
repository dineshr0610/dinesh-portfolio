<script setup lang="ts">
/** Create/edit form for `social_highlights`. Accepts a post link or embed code. */
import { computed, reactive, ref, watch } from 'vue'
import { errMessage } from '~/utils/admin'
import { sanitizeEmbed, platformFromEmbed, postLinkFromEmbed } from '~/utils/embed'

const props = defineProps<{ initial?: any; mode: 'create' | 'edit' }>()
const { show } = useToast()
const router = useRouter()

const PLATFORMS = ['LinkedIn', 'YouTube', 'Instagram', 'Twitter', 'Other']
const init = props.initial || {}
const form = reactive({
  platform: init.platform ?? 'LinkedIn',
  title: init.title ?? '',
  source: init.embed_html ?? '',
  published: init.published ?? true,
})
const platforms = computed(() => PLATFORMS.includes(form.platform) ? PLATFORMS : [form.platform, ...PLATFORMS])

// Same sanitizer the server uses, so the preview is exactly what visitors will see.
const preview = computed(() => sanitizeEmbed(form.source))
const postLink = computed(() => postLinkFromEmbed(preview.value))
const status = computed(() => {
  const s = form.source.trim()
  if (!s) return null
  if (!preview.value) {
    return { ok: false, text: 'Not recognised. Paste a LinkedIn post link, a YouTube link, or the embed code (<iframe …>) from LinkedIn, YouTube, Instagram, Vimeo, X, Facebook, TikTok, Spotify or CodePen.' }
  }
  if (/^https:\/\//i.test(s)) return { ok: true, text: 'Link recognised. It will be saved as an embed that shows the full post.' }
  return { ok: true, text: 'Embed code recognised. Only the safe embed frame is kept; LinkedIn posts are always shown in full.' }
})

// Pick the platform automatically from what was pasted (only while the user hasn't chosen one).
let platformTouched = props.mode === 'edit'
watch(() => form.source, (s) => {
  if (platformTouched) return
  const p = platformFromEmbed(s)
  if (p) form.platform = p
})

const saving = ref(false)
const error = ref('')

async function submit() {
  error.value = ''
  if (!preview.value) { error.value = 'Add a supported post link or embed code first.'; return }
  saving.value = true
  try {
    const body = {
      platform: form.platform,
      title: form.title.trim(),
      embed_html: form.source.trim(),
      published: form.published,
    }
    props.mode === 'create'
      ? await $fetch('/api/admin/social-highlights/create', { method: 'POST', body })
      : await $fetch(`/api/admin/social-highlights/${init.id}`, { method: 'PUT', body })
    show('success', 'Highlight saved.')
    router.push('/admin/social-highlights')
  } catch (e) {
    error.value = errMessage(e, 'Could not save the highlight.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-6 rounded-xl bg-white p-6 shadow-sm" @submit.prevent="submit">
    <div>
      <label class="block text-sm font-medium text-gray-700" for="s-source">Post link or embed code <span class="text-red-600">*</span></label>
      <p class="mt-1 text-xs text-gray-500">
        LinkedIn: open the post → <b>⋯</b> → <b>Copy link to post</b> and paste it here.
        Embed code (<b>⋯</b> → <b>Embed this post</b>) also works.
      </p>
      <textarea
        id="s-source"
        v-model="form.source"
        required
        rows="4"
        class="mt-2 w-full px-3 py-2 font-mono text-sm"
        placeholder="https://www.linkedin.com/posts/…   or   <iframe src=&quot;https://www.linkedin.com/embed/…&quot;></iframe>"
      />
      <p
        v-if="status"
        class="mt-2 rounded-lg px-3 py-2 text-xs"
        :class="status.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'"
        role="status"
      >{{ status.text }}</p>
    </div>

    <div class="grid gap-4 sm:grid-cols-2">
      <div>
        <label class="block text-sm font-medium text-gray-700" for="s-platform">Platform</label>
        <select id="s-platform" v-model="form.platform" class="mt-1 w-full px-3 py-2" @change="platformTouched = true">
          <option v-for="p in platforms" :key="p" :value="p">{{ p }}</option>
        </select>
      </div>
      <div>
        <label class="block text-sm font-medium text-gray-700" for="s-title">Title (optional)</label>
        <input id="s-title" v-model="form.title" maxlength="200" class="mt-1 w-full px-3 py-2" placeholder="Shown above the post, e.g. My first appointment letter">
      </div>
    </div>

    <div v-if="preview">
      <div class="mb-2 flex items-center justify-between gap-3">
        <span class="text-xs font-semibold uppercase tracking-wider text-gray-500">Preview (as shown on the site)</span>
        <a v-if="postLink" :href="postLink" target="_blank" rel="noopener noreferrer" class="text-xs text-indigo-600 hover:underline">Open original ↗</a>
      </div>
      <div class="social-preview mx-auto h-[600px] w-full max-w-[504px] overflow-hidden rounded-lg border border-gray-200 bg-white" v-html="preview" />
      <p class="mt-2 text-xs text-gray-500">Visitors can scroll inside the post or open it full-size with “Read full post”.</p>
    </div>

    <label class="flex items-center gap-2 text-sm text-gray-700"><input v-model="form.published" type="checkbox"> Published (visible on the home page)</label>

    <p v-if="error" class="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">{{ error }}</p>

    <div class="flex justify-end gap-3 border-t border-gray-200 pt-5">
      <NuxtLink to="/admin/social-highlights" class="rounded-full px-4 py-2 text-sm text-gray-600 hover:text-gray-900">Cancel</NuxtLink>
      <button type="submit" :disabled="saving" class="rounded-lg bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {{ saving ? 'Saving…' : mode === 'create' ? 'Add highlight' : 'Save changes' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.social-preview :deep(iframe) {
  display: block;
  width: 100% !important;
  height: 100% !important;
  border: 0;
}
</style>
