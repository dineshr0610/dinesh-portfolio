import { requireAdmin } from '../../../utils/admin'
import { socialHighlightPayload } from '../../../utils/social'
import { syncRagRecord } from '../../../utils/rag/sync'

export default defineEventHandler(async (event) => {
    await requireAdmin(event)

    const id = event.context.params?.id
    if (!id) {
        throw createError({ statusCode: 400, statusMessage: 'Missing ID' })
    }

    const body = await readBody(event)
    const supabase = getServerSupabase()

    const { data, error } = await supabase
        .from('social_highlights')
        .update(socialHighlightPayload(body, true))
        .eq('id', id)
        .select()
        .single()

    if (error) {
        throw createError({ statusCode: 500, statusMessage: error.message })
    }

    return { ...data, index: await syncRagRecord(supabase, useRuntimeConfig(), 'social_highlights', id) }
})
