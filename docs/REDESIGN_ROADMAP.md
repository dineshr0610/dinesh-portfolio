# Redesign Roadmap

Status legend: ☐ todo · ◐ partial · ☑ done

Hard boundary: no changes to `server/`, `supabase/`, env var names or values, API request/response contracts, auth, or email delivery. **Held: `git diff` on those paths is empty.**

## P0: Foundation
- ☑ Design tokens: `app/assets/css/tailwind.css` (CSS vars) ⇄ `tailwind.config.js` (utilities). Colors (ink / bone / ion / ember / signal), fluid display scale, radii, shadows, easing, durations, z-index layers, breakpoints
- ☑ Fonts consolidated: one Google request (Inter, Instrument Serif, JetBrains Mono) + Fontshare Clash Display, declared in `nuxt.config.ts` head (no CSS `@import` chain)
- ☑ Motion system: `plugins/motion.ts` (`v-reveal` directive, SSR-safe, reduced-motion aware), `components/ui/SplitWords.vue` (masked headline reveal), `components/ui/ScrubText.vue` (scroll-scrubbed text), route transitions, CSS failsafe for intro states
- ☑ `utils/media.ts`: `cld()` Cloudinary transform helper + formatting helpers
- ☑ **Portrait system**: `assets-src/portraits/` + `npm run portraits` → AVIF/WebP/JPEG at 480/960 + `utils/portraits.manifest.json`; `usePortrait()` picks by time of day / daily / random; `<Portrait>` and `<ProfileImage>` share it
- ☑ `.rich` rich-text styles (replaces the missing typography plugin)

## P1: Signature home
- ☑ `components/three/NeuralCore.vue`: custom GLSL core + structured orbital ring, pointer and scroll response, off-screen/hidden-tab pause, DPR cap, reduced-motion still frame, full disposal
- ☑ Editorial hero, meta rail, figure caption
- ☑ Narrative: Intro (scrubbed statement + live stats) → Selected work (sticky product stack) → Capabilities → Recognition → Journey strip → Chitti teaser → Elsewhere (social + gallery) → Contact close
- ☑ Spline iframe removed; replaced by the native Chitti teaser (prefills `/ask?q=`)

## P2: Pages
- ☑ `/projects` (new): index + full case studies (browser-frame preview, build write-up, stack, links, "ask Chitti about this")
- ☑ `/about`: editorial bio, portrait, principles, toolkit, education, selected work, connect
- ☑ `/achievements`: stats, featured honours, sticky-year ledger, accessible detail sheet
- ☑ `/timeline`: cinematic Story launcher + chronological chapter spine (StoryPlayer untouched)
- ☑ `/gallery`: rhythmic editorial grid, rebuilt lightbox, keydown leak fixed, VanillaTilt removed
- ☑ `/ask`: conversation thread, prompts, retrieval steps, progressive reveal, per-message voice, composer (same API body)
- ☑ `/contact`: split layout, inline validation, copy email, success state (same payload)
- ☑ Shell: header (hide-on-scroll, full-screen mobile menu), footer now rendered, Chitti launcher, toasts, skip link
- ☑ AI proof cards restyled to the dark system
- ◐ Admin: layout shell + login restyled; individual admin CRUD pages keep their original light styling
- ◐ `/updates`: spacing and error copy only. Its backend table no longer exists (pre-existing)

## P3: Quality
- ☑ OG image paths fixed
- ☑ Responsive check at 390 / 1440 (no horizontal overflow)
- ☑ Production build passes; production server serves every route (200)
- ☑ No hydration warnings observed; frontend typecheck clean (remaining TS errors are pre-existing in `server/`)

## Next (optional)
- Restyle individual admin CRUD pages to the console look
- Generate a proper 1200×630 OG image (current one is 474×474)
- Remove now-unused components (`ProjectCard`, `ProjectsSection`, `GalleryCard`) and the `vanilla-tilt` / `@tresjs/*` deps after confirming nothing else needs them
- Lighthouse run on the Vercel preview deployment
