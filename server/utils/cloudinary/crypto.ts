/**
 * AES-256-GCM encryption for Cloudinary API secrets at rest.
 * The 32-byte key comes from the server-only runtime config `CLOUDINARY_MASTER_KEY` (base64).
 * Stored format: `v<keyVersion>:<iv b64>:<authTag b64>:<ciphertext b64>`.
 * Never log inputs or outputs of these functions.
 */
import { createCipheriv, createDecipheriv, randomBytes, createHash } from 'node:crypto'

export class CloudinaryConfigError extends Error {}

function masterKey(): Buffer {
  const raw = useRuntimeConfig().CLOUDINARY_MASTER_KEY as string | undefined
  if (!raw) throw new CloudinaryConfigError('CLOUDINARY_MASTER_KEY is not configured on the server.')
  const key = Buffer.from(raw, 'base64')
  if (key.length !== 32) throw new CloudinaryConfigError('CLOUDINARY_MASTER_KEY must be 32 bytes, base64-encoded.')
  return key
}

export function encryptSecret(plain: string, keyVersion = 1, key: Buffer = masterKey()): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const ct = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `v${keyVersion}:${iv.toString('base64')}:${tag.toString('base64')}:${ct.toString('base64')}`
}

export function decryptSecret(stored: string, key: Buffer = masterKey()): string {
  const [ver, ivB, tagB, ctB] = stored.split(':')
  if (!ver?.startsWith('v') || !ivB || !tagB || !ctB) throw new CloudinaryConfigError('Stored credential is malformed.')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivB, 'base64'))
  decipher.setAuthTag(Buffer.from(tagB, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(ctB, 'base64')), decipher.final()]).toString('utf8')
}

/**
 * Cloudinary request signature: params sorted by name, `k=v` joined with `&`, secret appended, hashed.
 * `file`, `cloud_name`, `resource_type` and `api_key` must NOT be included (per Cloudinary docs).
 * Cloudinary accepts SHA-1 and SHA-256 by default; we use SHA-256.
 */
export function signParams(params: Record<string, string | number>, secret: string, algo: 'sha256' | 'sha1' = 'sha256'): string {
  const toSign = Object.keys(params)
    .filter(k => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map(k => `${k}=${params[k]}`)
    .join('&')
  return createHash(algo).update(toSign + secret).digest('hex')
}
