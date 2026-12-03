<script setup lang="ts">
import GalleryForm from '~/components/admin/forms/GalleryForm.vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'New gallery item — Console' })
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">New gallery item</h1>
      <div class="flex gap-4 text-sm">
        <NuxtLink to="/admin/gallery/bulk" class="font-semibold text-indigo-600">Add many at once →</NuxtLink>
        <NuxtLink to="/admin/gallery" class="text-gray-500 hover:underline">← Gallery</NuxtLink>
      </div>
    </div>
    <GalleryForm mode="create" />
  </div>
</template>
