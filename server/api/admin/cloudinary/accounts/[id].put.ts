// PUT /api/admin/cloudinary/accounts/:id: update metadata; optionally rotate the API key/secret.
// A rotated secret is verified live before it replaces the stored one.
import { requireAdmin } from '../../../../utils/admin'
import { ACCOUNTS_TABLE, getAccount, publicAccount, tableError, cleanFolder, cleanText, type AccountRow } from '../../../../utils/cloudinary/accounts'
import { encryptSecret } from '../../../../utils/cloudinary/crypto'
import { checkCredentials } from '../../../../utils/cloudinary/check'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const id = getRouterParam(event, 'id') as string
  const body = await readBody(event)
  const supabase = getServerSupabase()
  const row = await getAccount(supabase, id)

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }
  if (body?.display_name !== undefined) updates.display_name = cleanText(body.display_name, 80, 'Display name', true)
  if (body?.default_folder !== undefined) updates.default_folder = cleanFolder(body.default_folder) || null

  const warn = body?.warn_threshold !== undefined ? Number(body.warn_threshold) : row.warn_threshold
  const crit = body?.critical_threshold !== undefined ? Number(body.critical_threshold) : row.critical_threshold
  if (!Number.isInteger(warn) || !Number.isInteger(crit) || warn < 1 || crit > 100 || warn >= crit) {
    throw createError({ statusCode: 400, statusMessage: 'Thresholds must be whole numbers with warning < critical ≤ 100.' })
  }
  updates.warn_threshold = warn
  updates.critical_threshold = crit

  // Credential rotation (both optional; secret required if key changes)
  const newKey = body?.api_key ? cleanText(body.api_key, 64, 'API key') : ''
  const newSecret = body?.api_secret ? cleanText(body.api_secret, 128, 'API secret') : ''
  if (newKey && !newSecret) throw createError({ statusCode: 400, statusMessage: 'Enter the API secret together with a new API key.' })
  if (newSecret) {
    const key = newKey || row.api_key
    if (!/^\d+$/.test(key)) throw createError({ statusCode: 400, statusMessage: 'API key should be numeric.' })
    const check = await checkCredentials(row.cloud_name, key, newSecret)
    if (!check.ok) throw createError({ statusCode: 400, statusMessage: check.error })
    const now = new Date().toISOString()
    Object.assign(updates, {
      api_key: key,
      api_secret_enc: encryptSecret(newSecret),
      folder_mode: check.folder_mode,
      last_test_ok: true,
      last_test_at: now,
      last_error: check.usage_error,
      ...(check.usage ? { last_usage: check.usage, last_usage_checked_at: now } : {}),
    })
  }

  const { data, error } = await supabase.from(ACCOUNTS_TABLE).update(updates).eq('id', id).select('*').single()
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  return { account: publicAccount(data as AccountRow) }
})
