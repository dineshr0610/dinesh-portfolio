<script setup lang="ts">
import AchievementForm from '~/components/admin/forms/AchievementForm.vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'New achievement — Console' })
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">New achievement</h1>
      <NuxtLink to="/admin/achievements" class="text-sm text-gray-500 hover:underline">← Achievements</NuxtLink>
    </div>
    <AchievementForm mode="create" />
  </div>
</template>
