// POST /api/admin/cloudinary/accounts: add an account.
// Credentials are verified live BEFORE anything is stored; the secret is stored encrypted only.
import { requireAdmin } from '../../../../utils/admin'
import { ACCOUNTS_TABLE, publicAccount, tableError, cleanFolder, cleanText, type AccountRow } from '../../../../utils/cloudinary/accounts'
import { encryptSecret } from '../../../../utils/cloudinary/crypto'
import { checkCredentials } from '../../../../utils/cloudinary/check'

export default defineEventHandler(async (event) => {
  await requireAdmin(event)
  const body = await readBody(event)

  const display_name = cleanText(body?.display_name, 80, 'Display name', true)
  const cloud_name = cleanText(body?.cloud_name, 80, 'Cloud name', true)
  const api_key = cleanText(body?.api_key, 64, 'API key', true)
  const api_secret = cleanText(body?.api_secret, 128, 'API secret', true)
  const default_folder = cleanFolder(body?.default_folder) || null
  if (!/^[a-z0-9_-]+$/i.test(cloud_name)) throw createError({ statusCode: 400, statusMessage: 'Cloud name looks invalid.' })
  if (!/^\d+$/.test(api_key)) throw createError({ statusCode: 400, statusMessage: 'API key should be numeric.' })

  const check = await checkCredentials(cloud_name, api_key, api_secret)
  if (!check.ok) throw createError({ statusCode: 400, statusMessage: check.error })

  const supabase = getServerSupabase()
  const { count, error: countErr } = await supabase.from(ACCOUNTS_TABLE).select('id', { count: 'exact', head: true }).eq('is_selected', true)
  const te0 = tableError(countErr, ACCOUNTS_TABLE)
  if (te0) throw te0

  const now = new Date().toISOString()
  const { data, error } = await supabase.from(ACCOUNTS_TABLE).insert({
    display_name,
    cloud_name,
    api_key,
    api_secret_enc: encryptSecret(api_secret),
    key_version: 1,
    default_folder,
    folder_mode: check.folder_mode,
    status: 'active',
    is_selected: !count, // first account becomes the default
    last_usage: check.usage,
    last_usage_checked_at: check.usage ? now : null,
    last_test_ok: true,
    last_test_at: now,
    last_error: check.usage_error,
  }).select('*').single()

  if (error?.code === '23505') throw createError({ statusCode: 409, statusMessage: 'An account with this cloud name already exists.' })
  const te = tableError(error, ACCOUNTS_TABLE)
  if (te) throw te
  return { account: publicAccount(data as AccountRow) }
})
