/** Poster image URL derived from a Cloudinary video (first frame, JPG). Null for non-Cloudinary URLs. */
export function videoPoster(url: string | null | undefined): string | null {
  if (!url || !/res\.cloudinary\.com\/[^/]+\/video\/upload\//.test(url)) return null
  const [head, tail] = url.split('/upload/')
  if (!tail) return null
  return `${head}/upload/so_0/${tail.replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg')}`
}

/** "my-trip_photo-01" -> "My trip photo 01" */
export function titleFromName(name: string | null | undefined): string {
  const base = String(name ?? '').split('/').pop()!.replace(/\.[a-z0-9]+$/i, '').replace(/_[a-z0-9]{6}$/i, '')
  const t = base.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim()
  return t ? t[0]!.toUpperCase() + t.slice(1) : 'Untitled'
}
