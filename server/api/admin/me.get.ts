// GET /api/admin/me — used by the client route middleware to confirm admin access.
// Returns only the signed-in admin's email; 401/403 otherwise.
import { requireAdmin } from '../../utils/admin'

export default defineEventHandler(async (event) => {
    const user = await requireAdmin(event)
    return { email: user.email }
})
