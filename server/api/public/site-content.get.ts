// GET /api/public/site-content — editable site text, merged over the original hard-coded defaults.
import { getSiteContent } from '../../utils/siteContent'

export default defineEventHandler(async (event) => {
  const { content } = await getSiteContent(getServerSupabase())
  setHeader(event, 'Cache-Control', 'public, max-age=60, s-maxage=60, stale-while-revalidate=600')
  return content
})
