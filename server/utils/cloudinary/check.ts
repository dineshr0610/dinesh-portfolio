/**
 * Live credential check: 3 documented Admin API calls (each counts toward the 500/h free-plan limit).
 *   GET /ping                 → credentials + reachability
 *   GET /config?settings=true → settings.folder_mode ('fixed' | 'dynamic')
 *   GET /usage                → quota + media_limits
 */
import { adminApi, summariseUsage, type UsageSummary } from './accounts'

export type CheckResult =
  | { ok: true; folder_mode: 'fixed' | 'dynamic' | null; usage: UsageSummary | null; usage_error: string | null }
  | { ok: false; error: string }

export async function checkCredentials(cloudName: string, apiKey: string, secret: string): Promise<CheckResult> {
  const ping = await adminApi(cloudName, apiKey, secret, 'ping')
  if (!ping.ok) return { ok: false, error: ping.status === 404 ? 'Cloud name not found on Cloudinary.' : ping.error }

  const cfg = await adminApi(cloudName, apiKey, secret, 'config?settings=true')
  const mode = cfg.ok ? cfg.body?.settings?.folder_mode : null
  const folder_mode = mode === 'fixed' || mode === 'dynamic' ? mode : null

  const usage = await adminApi(cloudName, apiKey, secret, 'usage')
  return {
    ok: true,
    folder_mode,
    usage: usage.ok ? summariseUsage(usage.body) : null,
    usage_error: usage.ok ? null : usage.error,
  }
}
