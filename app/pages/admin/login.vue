<script setup lang="ts">
import { ref } from 'vue'

definePageMeta({
  layout: false // optional: keeps login clean
})

const supabase = useSupabaseClient()

const email = ref('')
const password = ref('')
const loading = ref(false)
const error = ref('')

async function login() {
  error.value = ''
  loading.value = true

  try {
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.value.trim(),
      password: password.value
    })

    if (authError) {
      error.value = authError.message
      return
    }

    // ✅ Successful login → go to admin dashboard
    await navigateTo('/admin')
  } catch (e) {
    error.value = 'Login failed. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-ink-0 px-4">
    <div class="w-full max-w-sm rounded-panel border border-line bg-ink-1 p-8">
      <p class="font-mono text-[11px] uppercase tracking-[0.14em] text-bone-faint">Content console</p>
      <h1 class="mt-3 font-display text-3xl text-bone">Sign in</h1>
      <p class="mb-8 mt-2 text-sm text-bone-dim">Restricted access</p>

      <form @submit.prevent="login" class="space-y-5">
        <div>
          <label for="admin-email" class="mb-2 block text-sm text-bone-dim">Email</label>
          <input
            id="admin-email"
            v-model="email"
            type="email"
            required
            autocomplete="username"
            class="h-12 w-full rounded-xl border border-line-strong bg-ink-0 px-4 text-bone placeholder:text-bone-faint focus:border-ion focus:outline-none"
            placeholder="admin@email.com"
          />
        </div>

        <div>
          <label for="admin-password" class="mb-2 block text-sm text-bone-dim">Password</label>
          <input
            id="admin-password"
            v-model="password"
            type="password"
            required
            autocomplete="current-password"
            class="h-12 w-full rounded-xl border border-line-strong bg-ink-0 px-4 text-bone placeholder:text-bone-faint focus:border-ion focus:outline-none"
            placeholder="••••••••"
          />
        </div>

        <div v-if="error" class="text-sm text-[#FF9B9B]" role="alert">
          {{ error }}
        </div>

        <button
          type="submit"
          :disabled="loading"
          class="btn-primary w-full disabled:opacity-60"
        >
          {{ loading ? 'Signing in…' : 'Sign In' }}
        </button>
      </form>
    </div>
  </div>
</template>
