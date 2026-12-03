import { serverSupabaseClient } from '#supabase/server'
import { sanitizeEmbed, postLinkFromEmbed } from '../utils/embed'

export default defineEventHandler(async (event) => {
    const client = await serverSupabaseClient(event)

    const { data, error } = await client
        .from('social_highlights')
        .select('id, platform, title, embed_html, published')
        .eq('published', true)

    if (error) {
        throw createError({ statusCode: 500, statusMessage: error.message })
    }

    if (!data || data.length === 0) return []

    // Defense in depth: embed markup is rendered with v-html, so sanitize on read too
    // (covers rows saved before write-time sanitizing existed). Rows with nothing safe are hidden.
    const safe = (data as any[])
        .map(row => {
            const embed_html = sanitizeEmbed(row.embed_html)
            return { ...row, embed_html, post_url: postLinkFromEmbed(embed_html) }
        })
        .filter(row => row.embed_html)

    // Random order per request for "freshness" (unchanged behaviour)
    for (let i = safe.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [safe[i], safe[j]] = [safe[j], safe[i]]
    }
    return safe
})
