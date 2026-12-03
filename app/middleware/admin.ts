// app/middleware/admin.ts
// Client-side guard for /admin pages. The allowlist lives only on the server
// (server/utils/admin.ts); here we ask /api/admin/me. Every admin API route
// still enforces requireAdmin on its own.

let confirmedEmail: string | null = null

export default defineNuxtRouteMiddleware(async () => {
    if (import.meta.server) return

    const supabase = useSupabaseClient()
    const { data, error } = await supabase.auth.getUser()

    if (error || !data?.user?.email) {
        confirmedEmail = null
        return navigateTo('/admin/login')
    }

    if (confirmedEmail === data.user.email) return

    try {
        await $fetch('/api/admin/me')
        confirmedEmail = data.user.email
    } catch (e: any) {
        confirmedEmail = null
        if (e?.statusCode === 403 || e?.response?.status === 403) await supabase.auth.signOut()
        return navigateTo('/admin/login')
    }
})
