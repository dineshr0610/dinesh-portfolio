<script setup lang="ts">
import { CheckIcon } from '@heroicons/vue/24/outline'
import { ref, reactive, computed } from 'vue'
import SplitWords from '~/components/ui/SplitWords.vue'

useHead({ title: 'Contact — Dinesh R' })

const { show } = useToast()

// Editable in Admin → Profile & site text (falls back to the original text)
const site = useSiteContent()
const profile = computed(() => site.value.profile)
const EMAIL = computed(() => profile.value.email)

const name = ref('')
const email = ref('')
const message = ref('')
const company = ref('') // honeypot

const loading = ref(false)
const sent = ref(false)
const copied = ref(false)
const touched = reactive({ name: false, email: false, message: false })
const errors = reactive<{ name?: string; email?: string; message?: string }>({})

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Same rules as before, reported per field.
function validateField(field: 'name' | 'email' | 'message') {
  if (field === 'name') errors.name = name.value.trim() ? undefined : 'Please enter your name.'
  if (field === 'email') {
    const e = email.value.trim()
    errors.email = !e ? 'Please enter your email.' : !EMAIL_RE.test(e) ? 'Please enter a valid email.' : undefined
  }
  if (field === 'message') {
    const m = message.value.trim()
    errors.message = !m ? 'Please write a message.' : m.length < 10 ? 'Message too short (10 characters minimum).' : undefined
  }
  return !errors[field]
}

function blur(field: 'name' | 'email' | 'message') {
  touched[field] = true
  validateField(field)
}

async function handleSubmit() {
  if (company.value.trim() !== '') return // spam
  touched.name = touched.email = touched.message = true
  const ok = [validateField('name'), validateField('email'), validateField('message')].every(Boolean)
  if (!ok) {
    show('error', errors.name || errors.email || errors.message || 'Please check the form.')
    return
  }

  loading.value = true

  try {
    await $fetch('/api/contact', {
      method: 'POST',
      body: {
        title: 'Portfolio Contact',
        name: name.value.trim(),
        email: email.value.trim(),
        message: message.value.trim()
      }
    })
  } catch (err) {
    console.error('Contact API failed:', err)
    loading.value = false
    show('error', 'Failed to send message. Please try again later.')
    return
  }

  name.value = ''
  email.value = ''
  message.value = ''
  company.value = ''
  touched.name = touched.email = touched.message = false

  show('success', 'Message sent. Thank you!')
  sent.value = true
  loading.value = false
}

async function copyEmail() {
  try {
    await navigator.clipboard.writeText(EMAIL.value)
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    window.location.href = `mailto:${EMAIL.value}`
  }
}
</script>

<template>
  <div class="pt-[calc(var(--header-h)+4rem)] md:pt-[calc(var(--header-h)+7rem)]">
    <section class="shell grid gap-16 pb-[var(--section-y)] lg:grid-cols-12 lg:gap-10">
      <!-- ═══ Left ═══ -->
      <div class="lg:col-span-6">
        <p class="eyebrow-index mb-8">Contact</p>
        <SplitWords
          tag="h1"
          intro
          class="display text-display-lg text-balance"
          :segments="[{ text: 'Say', }, { text: 'hello.', class: 'serif-em text-ion' }]"
        />
        <p class="lede mt-8">
          Internships, collaborations, a project you’d like a second pair of eyes on, or just a good question.
          I read everything and reply within a couple of days.
        </p>

        <div class="mt-14 space-y-8" v-reveal>
          <div>
            <p class="eyebrow mb-3 text-bone-faint">Email</p>
            <div class="flex flex-wrap items-center gap-3">
              <a :href="`mailto:${EMAIL}`" class="link-u font-display text-[clamp(1.25rem,2.4vw,1.9rem)] text-bone">{{ EMAIL }}</a>
              <button type="button" class="chip transition-colors hover:border-line-strong hover:text-bone" @click="copyEmail">
                <CheckIcon v-if="copied" class="h-3.5 w-3.5" aria-hidden="true" />{{ copied ? 'Copied' : 'Copy' }}
              </button>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-6 border-t border-line pt-8 sm:grid-cols-3">
            <div>
              <p class="eyebrow mb-2 text-bone-faint">Elsewhere</p>
              <a v-if="profile.linkedin_url" :href="profile.linkedin_url" target="_blank" rel="noopener" class="link-u block text-bone">LinkedIn ↗</a>
              <a v-if="profile.github_url" :href="profile.github_url" target="_blank" rel="noopener" class="link-u mt-1 block text-bone">GitHub ↗</a>
            </div>
            <div>
              <p class="eyebrow mb-2 text-bone-faint">Availability</p>
              <p class="flex items-center gap-2 text-bone"><span class="h-1.5 w-1.5 rounded-full bg-signal" />{{ profile.availability }}</p>
            </div>
            <div>
              <p class="eyebrow mb-2 text-bone-faint">In a hurry?</p>
              <NuxtLink to="/ask" class="link-u text-bone">Ask Chitti →</NuxtLink>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ Form ═══ -->
      <div class="lg:col-span-6 lg:col-start-7 xl:col-span-5 xl:col-start-8">
        <div class="rounded-panel border border-line bg-ink-1 p-6 md:p-10" v-reveal="{ y: 40 }">
          <Transition name="swap" mode="out-in">
            <div v-if="sent" key="sent" class="flex min-h-[420px] flex-col items-start justify-center">
              <span class="grid h-14 w-14 place-items-center rounded-full bg-signal/15 text-2xl text-signal" aria-hidden="true"><CheckIcon class="h-6 w-6" aria-hidden="true" /></span>
              <h2 class="display mt-8 text-3xl">Message received.</h2>
              <p class="mt-3 max-w-sm text-bone-dim">Thank you for writing. You’ll hear back from me soon, usually within two days.</p>
              <button type="button" class="btn-ghost mt-10" @click="sent = false">Send another</button>
            </div>

            <form v-else key="form" novalidate class="space-y-7" @submit.prevent="handleSubmit">
              <div class="field" :class="{ invalid: touched.name && errors.name }">
                <label for="c-name">Name</label>
                <input
                  id="c-name"
                  v-model="name"
                  type="text"
                  autocomplete="name"
                  placeholder="Your name"
                  :aria-invalid="!!(touched.name && errors.name)"
                  aria-describedby="c-name-err"
                  @blur="blur('name')"
                  @input="touched.name && validateField('name')"
                >
                <p id="c-name-err" class="err" role="alert">{{ touched.name ? errors.name : '' }}</p>
              </div>

              <div class="field" :class="{ invalid: touched.email && errors.email }">
                <label for="c-email">Email</label>
                <input
                  id="c-email"
                  v-model="email"
                  type="email"
                  autocomplete="email"
                  inputmode="email"
                  placeholder="you@example.com"
                  :aria-invalid="!!(touched.email && errors.email)"
                  aria-describedby="c-email-err"
                  @blur="blur('email')"
                  @input="touched.email && validateField('email')"
                >
                <p id="c-email-err" class="err" role="alert">{{ touched.email ? errors.email : '' }}</p>
              </div>

              <!-- honeypot: hidden from people and assistive tech -->
              <div class="hidden" aria-hidden="true">
                <label>Company (leave empty)<input v-model="company" type="text" autocomplete="off" tabindex="-1"></label>
              </div>

              <div class="field" :class="{ invalid: touched.message && errors.message }">
                <label for="c-msg" class="flex justify-between">
                  <span>Message</span>
                  <span class="font-mono text-[11px] text-bone-faint">{{ message.trim().length }}</span>
                </label>
                <textarea
                  id="c-msg"
                  v-model="message"
                  rows="6"
                  placeholder="Tell me a little about what you have in mind…"
                  :aria-invalid="!!(touched.message && errors.message)"
                  aria-describedby="c-msg-err"
                  @blur="blur('message')"
                  @input="touched.message && validateField('message')"
                />
                <p id="c-msg-err" class="err" role="alert">{{ touched.message ? errors.message : '' }}</p>
              </div>

              <button :disabled="loading" type="submit" class="btn-primary w-full justify-between disabled:opacity-60">
                <span>{{ loading ? 'Sending…' : 'Send message' }}</span>
                <svg v-if="loading" class="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".25" stroke-width="3" /><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>
                <span v-else class="btn-arrow" aria-hidden="true">→</span>
              </button>
            </form>
          </Transition>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.field label { @apply mb-2.5 block text-sm text-bone-dim; }
.field input,
.field textarea {
  @apply block w-full resize-none border-0 border-b border-line-strong bg-transparent px-0 py-3 text-lg text-bone placeholder:text-bone-faint/70
         transition-colors duration-250 focus:border-ion focus:outline-none focus:ring-0;
}
.field input:focus-visible,
.field textarea:focus-visible { outline: none; box-shadow: 0 1px 0 0 var(--ion); }
.field.invalid input,
.field.invalid textarea { border-color: #FF8A8A; }
.err { @apply mt-2 min-h-[1.25rem] text-sm text-[#FF9B9B]; }

.swap-enter-active, .swap-leave-active { transition: opacity 400ms var(--ease-out), transform 400ms var(--ease-out); }
.swap-enter-from { opacity: 0; transform: translateY(12px); }
.swap-leave-to { opacity: 0; transform: translateY(-8px); }
</style>
