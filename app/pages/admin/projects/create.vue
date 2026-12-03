<script setup lang="ts">
import ProjectForm from '~/components/admin/forms/ProjectForm.vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
useHead({ title: 'New project — Console' })
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <div class="mb-6 flex items-center justify-between">
      <h1 class="text-2xl font-bold">New project</h1>
      <NuxtLink to="/admin/projects" class="text-sm text-gray-500 hover:underline">← Projects</NuxtLink>
    </div>
    <ProjectForm mode="create" />
  </div>
</template>
