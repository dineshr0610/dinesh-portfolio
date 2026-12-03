<script setup lang="ts">
import { ref, onMounted } from 'vue'
import ProjectForm from '~/components/admin/forms/ProjectForm.vue'
import { errMessage } from '~/utils/admin'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Edit project — Console' })

const route = useRoute()
const item = ref<any>(null)
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    item.value = await $fetch<any>('/api/admin/projects', { query: { id: route.params.id } })
    if (!item.value) error.value = 'Project not found.'
  } catch (e) {
    error.value = errMessage(e, 'Project not found.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">Edit project</h1>
      <NuxtLink to="/admin/projects" class="text-sm text-gray-500 hover:underline">← Projects</NuxtLink>
    </div>
    <div v-if="loading" class="py-16 text-center text-sm text-gray-500">Loading…</div>
    <p v-else-if="error" class="rounded-xl bg-red-50 p-6 text-sm text-red-800">{{ error }}</p>
    <ProjectForm v-else mode="edit" :initial="item" />
  </div>
</template>
