<script setup lang="ts">
import { ref, onMounted } from 'vue'
import SocialHighlightForm from '~/components/admin/forms/SocialHighlightForm.vue'
import { errMessage } from '~/utils/admin'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Edit social highlight — Console' })

const route = useRoute()
const item = ref<any>(null)
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    item.value = await $fetch<any>(`/api/admin/social-highlights/${route.params.id}`)
  } catch (e) {
    error.value = errMessage(e, 'Could not load the highlight.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">Edit social highlight</h1>
      <NuxtLink to="/admin/social-highlights" class="text-sm text-gray-500 hover:underline">← Social highlights</NuxtLink>
    </div>
    <div v-if="loading" class="py-16 text-center text-sm text-gray-500">Loading…</div>
    <p v-else-if="error" class="rounded-xl bg-red-50 p-6 text-sm text-red-800">{{ error }}</p>
    <SocialHighlightForm v-else mode="edit" :initial="item" />
  </div>
</template>
