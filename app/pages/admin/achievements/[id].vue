<script setup lang="ts">
import { ref, onMounted } from 'vue'
import AchievementForm from '~/components/admin/forms/AchievementForm.vue'
import { errMessage } from '~/utils/admin'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'Edit achievement — Console' })

const route = useRoute()
const item = ref<any>(null)
const loading = ref(true)
const error = ref('')

onMounted(async () => {
  try {
    const all = await $fetch<any[]>('/api/admin/achievements')
    item.value = all.find(i => i.id === route.params.id) || null
    if (!item.value) error.value = 'Achievement not found.'
  } catch (e) {
    error.value = errMessage(e, 'Could not load the achievement.')
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">Edit achievement</h1>
      <NuxtLink to="/admin/achievements" class="text-sm text-gray-500 hover:underline">← Achievements</NuxtLink>
    </div>
    <div v-if="loading" class="py-16 text-center text-sm text-gray-500">Loading…</div>
    <p v-else-if="error" class="rounded-xl bg-red-50 p-6 text-sm text-red-800">{{ error }}</p>
    <AchievementForm v-else mode="edit" :initial="item" />
  </div>
</template>
