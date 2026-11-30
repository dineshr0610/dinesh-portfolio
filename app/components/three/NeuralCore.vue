<script setup lang="ts">
/**
 * NeuralCore: the site's signature WebGL object.
 * One sculpted, noise-displaced "mind" with iridescent fresnel and topographic contour
 * lines, orbited by a single structured ring of data points. It represents Chitti, the AI
 * that runs on this portfolio.
 *
 * Performance contract:
 *  - three.js is dynamically imported on mount (never in SSR or the entry chunk)
 *  - DPR capped (1.75 desktop / 1.25 mobile), lower geometry detail on mobile
 *  - render loop pauses when off-screen or the tab is hidden
 *  - reduced motion → static frame, no loop
 *  - every GPU resource is disposed on unmount
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { detectDeviceTier, markWebGLLost } from '~/composables/useDeviceTier'

export type CoreState = 'idle' | 'thinking' | 'answering'

const props = withDefaults(defineProps<{
  /** Element whose scroll progress drives the "recede" transition (defaults to the canvas parent). */
  scrollTarget?: HTMLElement | null
  /** hero: full-bleed, pointer + scroll reactive. mini: centred avatar (Chitti on /ask). */
  variant?: 'hero' | 'mini'
  /** Visible AI state: drives surface energy and speed. */
  state?: CoreState
}>(), { scrollTarget: null, variant: 'hero', state: 'idle' })

const emit = defineEmits<{ ready: []; unsupported: [] }>()

const root = ref<HTMLDivElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
let teardown: (() => void) | null = null

// Ashima Arts / Stefan Gustavson 3D simplex noise (MIT)
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`

const CORE_VERT = /* glsl */`
uniform float uTime;
uniform float uAmp;
uniform float uReveal;
uniform vec3 uPointer;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDisp;
varying vec3 vObj;
${NOISE}
float field(vec3 p){
  float t = uTime * 0.16;
  float d = snoise(p * 0.95 + vec3(0.0, t, t * 0.6)) * 0.62
          + snoise(p * 2.1 - vec3(t * 0.8, 0.0, t)) * 0.14;
  // gentle swell toward the pointer
  float toward = max(dot(normalize(p), uPointer), 0.0);
  d += pow(toward, 6.0) * 0.55;
  return d * uAmp * (0.55 + 0.45 * uReveal);
}
vec3 displace(vec3 p){ return p + normalize(p) * field(p); }
void main(){
  vec3 n = normalize(normal);
  vec3 t = normalize(abs(n.y) > 0.99 ? cross(n, vec3(1.0,0.0,0.0)) : cross(n, vec3(0.0,1.0,0.0)));
  vec3 b = normalize(cross(n, t));
  float e = 0.012;
  vec3 p0 = displace(position);
  vec3 p1 = displace(position + t * e);
  vec3 p2 = displace(position + b * e);
  vec3 dn = normalize(cross(p1 - p0, p2 - p0));
  if (dot(dn, n) < 0.0) dn = -dn;
  vDisp = field(position);
  vObj = position;
  vec4 mv = modelViewMatrix * vec4(p0, 1.0);
  vViewDir = normalize(-mv.xyz);
  vNormal = normalize(normalMatrix * dn);
  gl_Position = projectionMatrix * mv;
}`

const CORE_FRAG = /* glsl */`
uniform float uTime;
uniform float uReveal;
uniform vec3 uIon;
uniform vec3 uEmber;
uniform vec3 uBone;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vDisp;
varying vec3 vObj;
void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vViewDir);
  float ndv = max(dot(N, V), 0.0);
  float fres = pow(1.0 - ndv, 2.4);

  // iridescent rim: ion (cool) → violet → ember (warm) across the surface
  float k = smoothstep(-0.55, 0.75, N.y * 0.7 + N.x * 0.35 + vDisp * 1.6);
  vec3 violet = vec3(0.62, 0.45, 1.0);
  vec3 irid = mix(mix(uIon, violet, smoothstep(0.0, 0.5, k)), uEmber, smoothstep(0.55, 1.0, k));

  vec3 L = normalize(vec3(0.55, 0.85, 0.6));
  float diff = max(dot(N, L), 0.0);
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 64.0);

  vec3 base = vec3(0.03, 0.034, 0.06);
  vec3 col = base + diff * 0.12 * mix(uIon, violet, 0.4);
  col += irid * fres * 1.9;
  col += irid * pow(1.0 - ndv, 6.0) * 0.8;   // hot outer rim
  col += uBone * spec * 0.7;

  // topographic contour lines: an engineering drawing etched into the form
  float bands = abs(fract(vDisp * 9.0 + vObj.y * 1.5 - uTime * 0.03) - 0.5);
  float line = 1.0 - smoothstep(0.0, 0.035, bands);
  col += mix(uIon, uBone, 0.35) * line * (0.05 + 0.18 * fres) * uReveal;

  gl_FragColor = vec4(col * (0.35 + 0.65 * uReveal), 1.0);
}`

const RING_VERT = /* glsl */`
uniform float uTime;
uniform float uPixelRatio;
uniform float uSize;
uniform float uReveal;
attribute float aAngle;
attribute float aRadius;
attribute float aY;
attribute float aSpeed;
attribute float aSeed;
varying float vAlpha;
varying float vPacket;
void main(){
  float a = aAngle + uTime * aSpeed;
  vec3 p = vec3(cos(a) * aRadius, aY + sin(a * 3.0 + aSeed * 6.28) * 0.015, sin(a) * aRadius);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vPacket = step(0.975, aSeed);
  float tw = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed * 1.6) + aSeed * 40.0);
  // points behind the core read dimmer: depth cue without a depth test
  float front = smoothstep(-1.0, 1.0, p.z);
  vAlpha = (0.25 + 0.75 * tw) * (0.35 + 0.65 * front) * uReveal;
  gl_PointSize = uSize * (1.0 + vPacket * 1.8) * uPixelRatio * (8.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`

const RING_FRAG = /* glsl */`
uniform vec3 uBone;
uniform vec3 uIon;
varying float vAlpha;
varying float vPacket;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float soft = smoothstep(0.5, 0.0, d);
  vec3 col = mix(uBone, uIon, vPacket);
  gl_FragColor = vec4(col, soft * vAlpha * (0.8 + vPacket * 0.2));
}`

onMounted(async () => {
  const host = root.value
  const cv = canvas.value
  if (!host || !cv) return

  const tier = detectDeviceTier()
  if (tier === 'static') {
    emit('unsupported')
    return
  }
  const mini = props.variant === 'mini'

  let THREE: typeof import('three')
  try {
    THREE = await import('three')
  } catch {
    emit('unsupported')
    return
  }

  let renderer: InstanceType<typeof THREE.WebGLRenderer>
  try {
    renderer = new THREE.WebGLRenderer({
      canvas: cv,
      alpha: true,
      antialias: window.devicePixelRatio < 2,
      powerPreference: 'high-performance',
    })
  } catch {
    emit('unsupported')
    return
  }

  const isMobile = window.matchMedia('(max-width: 767px)').matches
  const lite = tier === 'lite' || mini
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const dprCap = mini ? 2 : lite ? 1.25 : 1.75
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap))
  renderer.setClearColor(0x000000, 0)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50)
  camera.position.set(0, 0, 8)

  const css = getComputedStyle(document.documentElement)
  const col = (v: string, fb: string) => new THREE.Color((css.getPropertyValue(v) || fb).trim())
  const uIon = { value: col('--ion', '#8E94FF') }
  const uEmber = { value: col('--ember', '#FFB46B') }
  const uBone = { value: col('--bone', '#ECE8E1') }

  const world = new THREE.Group()
  scene.add(world)

  // ── Core ──────────────────────────────────────────────────────────────
  const coreUniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.27 },
    uReveal: { value: reduced ? 1 : 0 },
    uPointer: { value: new THREE.Vector3(0, 0, 1) },
    uIon, uEmber, uBone,
  }
  const coreGeo = new THREE.IcosahedronGeometry(1, mini ? 18 : lite ? 22 : 44)
  const coreMat = new THREE.ShaderMaterial({
    vertexShader: CORE_VERT,
    fragmentShader: CORE_FRAG,
    uniforms: coreUniforms,
  })
  const core = new THREE.Mesh(coreGeo, coreMat)
  world.add(core)

  // ── Orbital ring ──────────────────────────────────────────────────────
  const ring = new THREE.Group()
  ring.rotation.set(1.2, 0, -0.32)
  world.add(ring)

  const count = mini ? 360 : lite ? 700 : 1600
  const aAngle = new Float32Array(count)
  const aRadius = new Float32Array(count)
  const aY = new Float32Array(count)
  const aSpeed = new Float32Array(count)
  const aSeed = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    // two tight bands, not a cloud: a deliberate structure
    const band = i % 5 === 0 ? 1 : 0
    const g = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 // ≈ gaussian
    aAngle[i] = Math.random() * Math.PI * 2
    aRadius[i] = (band ? 2.42 : 2.05) + g * (band ? 0.015 : 0.06)
    aY[i] = g * 0.025
    aSpeed[i] = (band ? -0.05 : 0.09) * (0.75 + Math.random() * 0.5)
    aSeed[i] = Math.random()
  }
  const ringGeo = new THREE.BufferGeometry()
  ringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  ringGeo.setAttribute('aAngle', new THREE.BufferAttribute(aAngle, 1))
  ringGeo.setAttribute('aRadius', new THREE.BufferAttribute(aRadius, 1))
  ringGeo.setAttribute('aY', new THREE.BufferAttribute(aY, 1))
  ringGeo.setAttribute('aSpeed', new THREE.BufferAttribute(aSpeed, 1))
  ringGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1))
  ringGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3)
  const ringUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uSize: { value: mini ? 2.4 : isMobile ? 4.2 : 3.6 },
    uReveal: { value: reduced ? 1 : 0 },
    uBone, uIon,
  }
  const ringMat = new THREE.ShaderMaterial({
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    uniforms: ringUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  ring.add(new THREE.Points(ringGeo, ringMat))

  // faint orbit path
  const pathPts: InstanceType<typeof THREE.Vector3>[] = []
  for (let i = 0; i <= 160; i++) {
    const a = (i / 160) * Math.PI * 2
    pathPts.push(new THREE.Vector3(Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7))
  }
  const pathGeo = new THREE.BufferGeometry().setFromPoints(pathPts)
  const pathMat = new THREE.LineBasicMaterial({ color: uBone.value, transparent: true, opacity: 0, depthWrite: false })
  ring.add(new THREE.Line(pathGeo, pathMat))

  // ── Layout ────────────────────────────────────────────────────────────
  const base = { x: 0, y: 0, s: 1 }
  function layout() {
    const w = Math.max(host!.clientWidth, 1)
    const h = Math.max(host!.clientHeight, 1)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const visH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z
    const visW = visH * camera.aspect
    if (mini) {
      base.x = 0
      base.y = 0
      base.s = Math.min(visW, visH) * 0.96 / 5.4
    } else if (w >= 1024) {
      base.x = visW * 0.21
      base.y = visH * 0.02
      base.s = Math.min(visH * 0.86, visW * 0.5) / 5.4
    } else if (w >= 768) {
      base.x = visW * 0.14
      base.y = visH * 0.12
      base.s = (visH * 0.62) / 5.4
    } else {
      base.x = 0
      base.y = visH * 0.22
      base.s = Math.min(visW * 1.05, visH * 0.5) / 5.4
    }
    if (reduced) render()
  }

  // ── Input ─────────────────────────────────────────────────────────────
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 }
  const onPointer = (e: PointerEvent) => {
    pointer.tx = (e.clientX / window.innerWidth) * 2 - 1
    pointer.ty = (e.clientY / window.innerHeight) * 2 - 1
  }
  let scrollP = 0
  const scrollEl = () => props.scrollTarget || host!.parentElement || host!
  const onScroll = () => {
    const r = scrollEl().getBoundingClientRect()
    scrollP = Math.min(Math.max(-r.top / Math.max(r.height, 1), 0), 1)
  }

  // ── Loop ──────────────────────────────────────────────────────────────
  // tiny clock (THREE.Clock is deprecated)
  let last = performance.now()
  let elapsed = 0
  const clock = {
    getDelta() { const now = performance.now(); const d = (now - last) / 1000; last = now; elapsed += d; return d },
    get elapsedTime() { return elapsed },
  }
  let raf = 0
  let running = false
  let visible = true
  let revealT = reduced ? 1 : 0
  const tmp = new THREE.Vector3()

  function render() {
    const s = base.s * (1 - scrollP * 0.25)
    world.scale.setScalar(s)
    world.position.set(base.x, base.y + scrollP * 1.2, 0)
    renderer.render(scene, camera)
  }

  // State energy: idle = calm, thinking = agitated + fast, answering = warm, steady pulse
  const STATE = {
    idle: { amp: 0.27, speed: 1 },
    thinking: { amp: 0.5, speed: 2.6 },
    answering: { amp: 0.36, speed: 1.5 },
  } as const
  let amp: number = STATE[props.state].amp
  let speed: number = STATE[props.state].speed
  let simT = 0
  coreUniforms.uAmp.value = amp

  function frame() {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(clock.getDelta(), 0.05)
    const t = clock.elapsedTime

    if (revealT < 1) revealT = Math.min(revealT + dt / 2.4, 1)
    const ease = 1 - Math.pow(1 - revealT, 4)
    coreUniforms.uReveal.value = ease
    ringUniforms.uReveal.value = Math.max(0, (ease - 0.25) / 0.75)
    pathMat.opacity = 0.09 * ringUniforms.uReveal.value

    const target = STATE[props.state]
    amp += (target.amp - amp) * Math.min(dt * 3, 1)
    speed += (target.speed - speed) * Math.min(dt * 3, 1)
    coreUniforms.uAmp.value = amp
    simT += dt * speed

    pointer.x += (pointer.tx - pointer.x) * 0.045
    pointer.y += (pointer.ty - pointer.y) * 0.045

    coreUniforms.uTime.value = simT
    ringUniforms.uTime.value = simT
    tmp.set(pointer.x, -pointer.y, 0.9).normalize()
    coreUniforms.uPointer.value.copy(tmp)

    core.rotation.y = t * 0.06 + pointer.x * 0.35
    core.rotation.x = pointer.y * 0.22
    ring.rotation.y = pointer.x * 0.12
    ring.rotation.x = 1.2 + pointer.y * 0.08 - scrollP * 0.5
    world.rotation.z = Math.sin(t * 0.15) * 0.03

    const intro = 0.82 + 0.18 * ease
    world.scale.setScalar(base.s * intro * (1 - scrollP * 0.25))
    world.position.set(base.x, base.y + scrollP * 1.2, 0)

    renderer.render(scene, camera)
  }

  function start() {
    if (running || reduced || !visible || document.hidden) return
    running = true
    last = performance.now() // don't count paused time
    frame()
  }
  function stop() {
    running = false
    cancelAnimationFrame(raf)
  }

  const io = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting
    visible ? start() : stop()
  }, { threshold: 0 })
  io.observe(host)

  const onVisibility = () => (document.hidden ? stop() : start())
  const ro = new ResizeObserver(layout)
  ro.observe(host)

  const onLost = (e: Event) => {
    e.preventDefault()
    stop()
    markWebGLLost()
    emit('unsupported')
  }
  cv.addEventListener('webglcontextlost', onLost)
  document.addEventListener('visibilitychange', onVisibility)
  if (!mini) {
    window.addEventListener('scroll', onScroll, { passive: true })
    if (!isMobile) window.addEventListener('pointermove', onPointer, { passive: true })
  }

  // Reduced motion has no loop: re-render a still frame when the state changes.
  const stopStateWatch = watch(() => props.state, (s) => {
    if (!reduced) return
    coreUniforms.uAmp.value = STATE[s].amp
    render()
  })

  layout()
  if (!mini) onScroll()
  if (reduced) render()
  else start()
  emit('ready')

  teardown = () => {
    stopStateWatch()
    stop()
    io.disconnect()
    ro.disconnect()
    cv.removeEventListener('webglcontextlost', onLost)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pointermove', onPointer)
    coreGeo.dispose(); coreMat.dispose()
    ringGeo.dispose(); ringMat.dispose()
    pathGeo.dispose(); pathMat.dispose()
    renderer.dispose()
  }
})

onBeforeUnmount(() => teardown?.())
</script>

<template>
  <div ref="root" class="absolute inset-0 pointer-events-none" aria-hidden="true">
    <canvas ref="canvas" class="block h-full w-full" />
  </div>
</template>
