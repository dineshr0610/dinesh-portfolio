<template>
  <div class="relative min-h-screen bg-ink-0 text-bone">
    <a href="#main" class="skip-link">Skip to content</a>
    <Header />
    <main id="main" tabindex="-1" class="focus:outline-none">
      <slot />
    </main>
    <Footer />
    <AICharacter />
    <ClientOnly><CursorLabel /></ClientOnly>
  </div>
</template>

<script setup lang="ts">
import Header from '~/components/Header.vue'
import Footer from '~/components/Footer.vue'
import AICharacter from '~/components/AICharacter.vue'
import CursorLabel from '~/components/ui/CursorLabel.vue'
</script>
