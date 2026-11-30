<script setup lang="ts">
const { toast } = useToast()
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-6 z-toast flex justify-center px-4" role="status" aria-live="polite">
    <Transition name="toast">
      <div
        v-if="toast"
        :key="toast.text"
        class="flex max-w-md items-center gap-3 rounded-full border border-line-strong bg-ink-2/95 py-3 pl-4 pr-5 text-sm text-bone shadow-float backdrop-blur-xl"
      >
        <span
          class="h-2 w-2 shrink-0 rounded-full"
          :class="{ 'bg-signal': toast.type === 'success', 'bg-[#FF7A7A]': toast.type === 'error', 'bg-ion': toast.type === 'info' }"
          aria-hidden="true"
        />
        {{ toast.text }}
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-enter-active, .toast-leave-active { transition: opacity 400ms var(--ease-out), transform 400ms var(--ease-out); }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(12px); }
</style>
