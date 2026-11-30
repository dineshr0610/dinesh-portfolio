<script setup lang="ts">
import { ref } from 'vue'
import MediaUploader from '~/components/admin/MediaUploader.vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Upload media — Console' })

const uploaded = ref<any[]>([])
</script>

<template>
  <div class="mx-auto max-w-4xl">
    <h1 class="text-2xl font-bold text-gray-900">Upload media</h1>
    <p class="mb-8 mt-1 max-w-2xl text-sm text-gray-500">
      Files go straight from your browser to Cloudinary. Copy the resulting URL into any content form
      (Projects, Achievements, Timeline, Gallery). Pasting URLs from anywhere else still works as before.
    </p>

    <div class="rounded-xl bg-white p-6 shadow-sm">
      <MediaUploader @uploaded="uploaded.unshift($event)" />
    </div>

    <section v-if="uploaded.length" class="mt-8">
      <h2 class="mb-3 text-lg font-semibold text-gray-900">Uploaded this session</h2>
      <ul class="divide-y divide-gray-200 rounded-xl bg-white shadow-sm">
        <li v-for="a in uploaded" :key="a.id" class="flex items-center gap-3 px-4 py-3 text-sm">
          <span class="rounded bg-gray-100 px-2 py-0.5 text-xs uppercase text-gray-600">{{ a.resource_type }}</span>
          <span class="min-w-0 flex-1 truncate font-mono text-xs text-gray-700">{{ a.secure_url }}</span>
          <a :href="a.secure_url" target="_blank" rel="noopener" class="text-xs font-semibold text-indigo-600">Open</a>
        </li>
      </ul>
    </section>
  </div>
</template>
