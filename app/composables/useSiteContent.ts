import { computed } from 'vue'
import { SITE_DEFAULTS } from '~/utils/siteDefaults'

/** Editable site text with the original hard-coded values as fallback (never empty). */
export function useSiteContent() {
  const { data } = useFetch<typeof SITE_DEFAULTS>('/api/public/site-content', {
    key: 'site-content',
    dedupe: 'defer',
    getCachedData: (key, nuxtApp) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
  })
  return computed(() => {
    const d: any = data.value || {}
    return {
      profile: { ...SITE_DEFAULTS.profile, ...(d.profile || {}) },
      home: { ...SITE_DEFAULTS.home, ...(d.home || {}) },
      about: { ...SITE_DEFAULTS.about, ...(d.about || {}) },
    } as typeof SITE_DEFAULTS
  })
}
