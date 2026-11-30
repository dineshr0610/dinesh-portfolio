/**
 * Portrait pipeline
 * -----------------
 * 1. Drop any photos (jpg/jpeg/png/webp/heic-as-jpg) into  assets-src/portraits/
 * 2. Optionally describe them in assets-src/portraits/portraits.config.json
 * 3. Run:  npm run portraits
 *
 * For every photo this writes 4:5 crops at 480px and 960px in AVIF, WebP and JPEG to
 * public/images/portraits/, and regenerates app/utils/portraits.manifest.json, which the
 * site reads to pick a portrait (by time of day or a daily rotation).
 *
 * Originals stay in assets-src/ (outside /public) so they are never deployed.
 */
const fs = require('fs')
const path = require('path')
const sharp = require('sharp')

const ROOT = path.resolve(__dirname, '..')
const SRC = path.join(ROOT, 'assets-src', 'portraits')
const OUT = path.join(ROOT, 'public', 'images', 'portraits')
const MANIFEST = path.join(ROOT, 'app', 'utils', 'portraits.manifest.json')
const WIDTHS = [480, 960]
const EXT = /\.(jpe?g|png|webp|avif|tiff?)$/i
const SLOTS = ['morning', 'afternoon', 'evening', 'night']

function slug(name) {
  return name.replace(EXT, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const cfgPath = path.join(SRC, 'portraits.config.json')
  const cfg = fs.existsSync(cfgPath) ? JSON.parse(fs.readFileSync(cfgPath, 'utf8')) : {}
  const photosCfg = cfg.photos || {}

  const files = fs.readdirSync(SRC).filter(f => EXT.test(f)).sort()
  if (!files.length) {
    console.error('No photos found in', SRC)
    process.exit(1)
  }

  const portraits = []
  for (const file of files) {
    const id = slug(file)
    const meta = photosCfg[file] || {}
    const focus = ['top', 'center', 'bottom', 'left', 'right'].includes(meta.focus) ? meta.focus : 'top'
    const when = Array.isArray(meta.when) ? meta.when.filter(w => SLOTS.includes(w)) : []

    for (const w of WIDTHS) {
      const h = Math.round(w * 1.25)
      const base = sharp(path.join(SRC, file)).rotate().resize({ width: w, height: h, fit: 'cover', position: focus })
      await base.clone().avif({ quality: 55 }).toFile(path.join(OUT, `${id}-${w}.avif`))
      await base.clone().webp({ quality: 78 }).toFile(path.join(OUT, `${id}-${w}.webp`))
      await base.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(OUT, `${id}-${w}.jpg`))
    }

    portraits.push({
      id,
      alt: meta.alt || 'Portrait of Dinesh R',
      when,
      base: `/images/portraits/${id}`,
      widths: WIDTHS,
    })
    console.log('✓', file, '→', id, when.length ? `(${when.join(', ')})` : '(any time)')
  }

  // remove outputs for photos that no longer exist
  const keep = new Set(portraits.flatMap(p => WIDTHS.flatMap(w => ['avif', 'webp', 'jpg'].map(e => `${p.id}-${w}.${e}`))))
  for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) fs.unlinkSync(path.join(OUT, f))

  const manifest = { mode: cfg.mode === 'daily' || cfg.mode === 'random' ? cfg.mode : 'time-of-day', portraits }
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n')
  console.log(`\n${portraits.length} portrait(s) → ${path.relative(ROOT, MANIFEST)} (mode: ${manifest.mode})`)
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
