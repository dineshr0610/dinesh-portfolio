import { readNow } from '../../utils/now'

// Public: the published "What I'm doing now" entry, or null (the Home section then hides itself).
// Never fails the Home page: storage problems are logged and treated as "nothing to show".
export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'public, max-age=0, s-maxage=30, stale-while-revalidate=60')
  try {
    const now = await readNow()
    if (!now || !now.published) return { now: null }
    return { now: { title: now.title, description: now.description, media: now.media, updated_at: now.updated_at } }
  } catch (e: any) {
    console.error('[now] read failed:', e?.statusMessage || e?.message)
    return { now: null }
  }
})
