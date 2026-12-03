<script setup lang="ts">
/**
 * A media URL field for content forms: paste a URL (unchanged behaviour), upload a file directly
 * to Cloudinary, or choose an existing asset from the media library. Stores ONLY the URL string,
 * so existing database columns and records keep working exactly as before.
 * Emits `asset` with the chosen/uploaded asset (e.g. so Gallery can set its type).
 */
import { ref, computed } from 'vue'
import MediaUploader from '~/components/admin/MediaUploader.vue'
import MediaLibrary from '~/components/admin/MediaLibrary.vue'

const props = withDefaults(defineProps<{
  modelValue?: string | null
  label: string
  accept?: 'image' | 'video' | 'any'
  folder?: string
  tags?: string[]
  hint?: string
  required?: boolean
  placeholder?: string
}>(), { modelValue: '', accept: 'image', folder: '', tags: () => [], hint: '', required: false, placeholder: 'https://res.cloudinary.com/…' })

const emit = defineEmits<{ 'update:modelValue': [value: string]; asset: [asset: any] }>()

const mode = ref<'none' | 'upload' | 'library'>('none')
const broken = ref(false)
const id = `mf-${Math.random().toString(36).slice(2, 9)}`

const url = computed({
  get: () => props.modelValue || '',
  set: (v: string) => { broken.value = false; emit('update:modelValue', v.trim()) },
})

const isVideo = computed(() => {
  if (props.accept === 'video') return true
  if (props.accept === 'image') return false
  return /\/video\/upload\//.test(url.value) || /\.(mp4|webm|mov|m3u8)(\?|$)/i.test(url.value)
})
const validUrl = computed(() => !url.value || /^(https?:\/\/|\/)/i.test(url.value))

function choose(asset: any) {
  url.value = asset.secure_url
  emit('asset', asset)
  mode.value = 'none'
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-2">
      <label :for="id" class="block text-sm font-medium text-gray-700">{{ label }}<span v-if="required" class="text-red-600"> *</span></label>
      <div class="flex gap-3 text-xs font-semibold">
        <button type="button" class="text-indigo-600" @click="mode = mode === 'upload' ? 'none' : 'upload'">{{ mode === 'upload' ? 'Close upload' : 'Upload' }}</button>
        <button type="button" class="text-indigo-600" @click="mode = 'library'">Choose from library</button>
        <button v-if="url" type="button" class="text-gray-500 hover:text-gray-900" @click="url = ''">Clear</button>
      </div>
    </div>

    <input :id="id" v-model.lazy="url" type="text" inputmode="url" :required="required" class="mt-1 w-full px-3 py-2 font-mono text-xs" :placeholder="placeholder">
    <p v-if="!validUrl" class="mt-1 text-xs text-red-700">Use a full https:// URL (or a site path starting with /).</p>
    <p v-else-if="hint" class="mt-1 text-xs text-gray-500">{{ hint }}</p>

    <div v-if="mode === 'upload'" class="mt-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <MediaUploader compact :multiple="false" :accept="accept" :folder="folder" :tags="tags" @uploaded="choose" />
    </div>

    <div v-if="url" class="mt-2 flex h-40 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-100">
      <p v-if="broken" class="px-4 text-center text-xs text-gray-500">Preview unavailable. Check that the URL opens in a browser.</p>
      <video v-else-if="isVideo" :key="url" :src="url" controls muted playsinline preload="metadata" class="h-full w-full bg-black object-contain" @error="broken = true" />
      <img v-else :key="url" :src="url" alt="" class="h-full w-full object-contain" @error="broken = true">
    </div>

    <Teleport to="body">
      <div v-if="mode === 'library'" class="admin-console fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 sm:p-8" role="dialog" aria-modal="true" :aria-label="`Choose ${label}`" @click.self="mode = 'none'">
        <div class="w-full max-w-5xl rounded-2xl bg-[#F4F2EE] p-5 text-[#16181F] shadow-xl">
          <div class="mb-4 flex items-center justify-between gap-4">
            <h2 class="text-lg font-semibold">Choose {{ accept === 'any' ? 'media' : `an ${accept}` }} for “{{ label }}”</h2>
            <button type="button" class="text-sm text-gray-600 hover:text-gray-900" @click="mode = 'none'">Close</button>
          </div>
          <MediaLibrary picker :accept="accept" @select="choose" />
        </div>
      </div>
    </Teleport>
  </div>
</template>
