<script setup lang="ts">
// Kept for old bookmarks: uploads now live on the Media library page.
definePageMeta({ layout: 'admin', middleware: 'admin' })
await navigateTo('/admin/media?upload=1', { replace: true })
</script>

<template>
  <div />
</template>
