<script setup lang="ts">
import { ref, onMounted } from 'vue'
import TimelineForm from '~/components/admin/forms/TimelineForm.vue'
import { errMessage } from '~/utils/admin'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Edit timeline entry — Console' })

const route = useRoute()
const item = ref<any>(null)
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    const all = await $fetch<any[]>('/api/admin/timeline')
    item.value = all.find(i => i.id === route.params.id) || null
    if (!item.value) error.value = 'Timeline entry not found.'
  } catch (e) {
    error.value = errMessage(e, 'Could not load the timeline entry.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">Edit timeline entry</h1>
      <NuxtLink to="/admin/timeline" class="text-sm text-gray-500 hover:underline">← Timeline</NuxtLink>
    </div>
    <div v-if="loading" class="py-16 text-center text-sm text-gray-500">Loading…</div>
    <p v-else-if="error" class="rounded-xl bg-red-50 p-6 text-sm text-red-800">{{ error }}</p>
    <TimelineForm v-else mode="edit" :initial="item" />
  </div>
</template>
