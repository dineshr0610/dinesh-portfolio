/**
 * Decides how much 3D a device should get. Client-only; call inside onMounted.
 *   full   : desktop-class GPU/CPU → full mesh detail, full ring
 *   lite   : phones, ≤4 cores, ≤4 GB memory → reduced detail, fewer points, lower DPR
 *   static : no WebGL, Save-Data on, or a previous context loss → CSS still (no WebGL at all)
 */
export type DeviceTier = 'full' | 'lite' | 'static'

let cached: DeviceTier | null = null
const LOST_KEY = 'nc-webgl-lost'

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function detectDeviceTier(): DeviceTier {
  if (cached) return cached
  if (typeof window === 'undefined') return 'static'

  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number }
  let lostBefore = false
  try { lostBefore = sessionStorage.getItem(LOST_KEY) === '1' } catch { /* storage blocked */ }

  if (nav.connection?.saveData || lostBefore || !hasWebGL()) {
    cached = 'static'
    return cached
  }

  const small = window.matchMedia('(max-width: 767px)').matches
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const weakCpu = (nav.hardwareConcurrency || 8) <= 4
  const lowMem = (nav.deviceMemory || 8) <= 4
  cached = small || (coarse && weakCpu) || weakCpu || lowMem ? 'lite' : 'full'
  return cached
}

/** Remember a lost WebGL context for this session so later pages skip straight to the static fallback. */
export function markWebGLLost() {
  cached = 'static'
  try { sessionStorage.setItem(LOST_KEY, '1') } catch { /* storage blocked */ }
}
