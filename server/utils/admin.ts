/**
 * Single source of truth for Admin authorization (server side).
 * The allowlist can be overridden with the server-only env var NUXT_ADMIN_EMAILS
 * (comma-separated). When unset, the two existing admin emails are used, so behaviour is unchanged.
 * The client middleware asks /api/admin/me instead of keeping its own copy of the list.
 */
import { serverSupabaseUser } from '#supabase/server'

const DEFAULT_ADMIN_EMAILS = [
    'dinesh2370049@ssn.edu.in',
    'bobby06102005@gmail.com'
]

export function adminEmails(): string[] {
    const raw = String((useRuntimeConfig() as any).ADMIN_EMAILS || '').trim()
    const list = raw ? raw.split(',').map(e => e.trim().toLowerCase()).filter(Boolean) : DEFAULT_ADMIN_EMAILS
    return list.length ? list : DEFAULT_ADMIN_EMAILS
}

/** @deprecated kept for backward compatibility; use adminEmails() */
export const ADMIN_EMAILS = DEFAULT_ADMIN_EMAILS

export function isAdminEmail(email?: string | null) {
    if (!email) return false
    return adminEmails().includes(email.toLowerCase())
}

/** 401 when not signed in, 403 when signed in but not an admin. */
export const requireAdmin = async (event: any) => {
    const user = await serverSupabaseUser(event)

    if (!user || !user.email) {
        throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
    }
    if (!isAdminEmail(user.email)) {
        throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
    }

    return user
}
