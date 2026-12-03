<script setup lang="ts">
import SocialHighlightForm from '~/components/admin/forms/SocialHighlightForm.vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Add social highlight — Console' })
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">Add social highlight</h1>
      <NuxtLink to="/admin/social-highlights" class="text-sm text-gray-500 hover:underline">← Social highlights</NuxtLink>
    </div>
    <SocialHighlightForm mode="create" />
  </div>
</template>
