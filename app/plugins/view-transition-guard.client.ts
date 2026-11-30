/**
 * When a navigation interrupts a running View Transition (e.g. a middleware redirect, or a fast
 * second click), the browser rejects the transition's promises with "AbortError: Transition was
 * skipped". Nuxt doesn't observe `ready`, so that surfaced as an unhandled rejection in the console.
 * Skipping is expected behaviour, so mark these promises as handled.
 */
export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.hook('page:view-transition:start', (transition: ViewTransition) => {
    const ignore = () => {}
    transition.ready?.catch(ignore)
    transition.finished?.catch(ignore)
    transition.updateCallbackDone?.catch(ignore)
  })
})
