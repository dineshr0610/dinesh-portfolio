# Design System & Experience Architecture

_Phase 2 specification · 2026-11-30_

**Status key:** **LIVE** = shipped in `c774ddb` · **PROPOSED** = specified here, awaiting approval before any code changes.

> **Update (Phase 2 + 3):** all eight PROPOSED steps in §8 were approved and implemented, then QA'd on the production build. Notes on how each landed:
> plaque tilt is a `v-tilt` directive (not a `TiltCard` component); admin CRUD pages are re-skinned by a scoped `.admin-console` CSS layer in `layouts/admin.vue` (no admin page template or script edited); the static fallback is the CSS `NeuralCoreStatic.vue` (no pre-rendered image needed); the card → case-study morph uses View Transitions with an instant anchor jump in `/projects`.

Hard boundary (unchanged): no edits to `server/`, `supabase/`, API contracts, auth, email delivery, env vars, or user configuration. Nuxt 4 + Vercel compatible.

---

## 1. Creative direction

### Directions explored

| | Direction | Idea | Verdict |
|---|---|---|---|
| A | **Neural Observatory** | A dark, quiet observatory where one living object (Chitti's mind) is studied. Editorial typography is the "instrument labels", warm accents mark human moments. | **Chosen** |
| B | Terminal brutalism | Monospace everything, green-on-black, ASCII frames | Rejected: the "hacker" cliché, low warmth, poor for storytelling |
| C | Aurora glass | Gradient blobs, frosted cards, neon | Rejected: the most common AI-template look; you asked to avoid glassmorphism |
| D | Paper editorial (light) | Magazine on off-white, photo-led | Rejected: loses the cinematic and 3D dimension, and clashes with the Story Player |

### Why A
- **Memorable:** one signature object (the Neural Core) instead of decoration. People remember "the site with the living orb that *is* the AI".
- **True to the owner:** a frontend engineer who builds AI. Interfaces (typography, motion) + intelligence (the core and Chitti).
- **Narrative:** cool *ion* light = technology; warm *ember* = human milestones (recognition, the about story). The palette itself tells the story.

**Brand line:** *Interfaces that think.*

**Voice:** first person, short declaratives, no hype words ("passionate", "cutting-edge"). Facts are drawn from the résumé, timeline and CMS only.

---

## 2. Design system

All tokens live in `app/assets/css/tailwind.css` (CSS variables) ⇄ `tailwind.config.js` (utilities). **LIVE**

### 2.1 Color

| Role | Token | Value | Use |
|---|---|---|---|
| Background | `ink-0` | `#06070B` | Page |
| Surface 1 | `ink-1` | `#0B0D14` | Panels, cards, alternate sections |
| Surface 2 | `ink-2` | `#11141D` | Media wells, user chat bubbles |
| Surface 3 | `ink-3` | `#191D29` | Placeholders |
| Text primary | `bone` | `#ECE8E1` | Headlines, body emphasis |
| Text secondary | `bone-dim` | `#A9A6A0` | Body, ≥ 4.5:1 on ink-0 |
| Text meta | `bone-faint` | `#7D7B77` | Labels, uppercase mono only |
| Hairline | `line` / `line-strong` | bone @ 8% / 16% | Dividers, borders |
| **Primary accent** | `ion` / `ion-deep` / `ion-glow` | `#8E94FF` / `#5B5FEF` / `#B9BCFF` | Links, focus, AI, active states |
| **Secondary accent** | `ember` / `ember-deep` | `#FFB46B` / `#E8873A` | Prestige: Recognition, About |
| Status | `signal` | `#7CF2C4` | Online, available, success |
| Error | `#FF9B9B` | — | Form errors only |

Rules: one accent per section. Never use ion and ember at equal weight in the same view (the hero core is the only place they blend).

### 2.2 Typography

| Role | Family | Use |
|---|---|---|
| Display | **Clash Display** 400–600 | Headlines, big numerals |
| Editorial accent | **Instrument Serif** *italic* | One or two emphasis words per headline (`.serif-em`) |
| Body | **Inter** 300–700 | Paragraphs, UI |
| Technical | **JetBrains Mono** 400–500 | Eyebrows, metadata, indices, dates |

| Scale | Size (fluid) | Line-height / tracking |
|---|---|---|
| `display-lg` | 52 → 136px | 0.9 / −3.5% |
| `display-md` | 44 → 88px | 0.95 / −3% |
| `display-sm` | 36 → 56px | 1.0 / −2% |
| `lede` | 18 → 22px | 1.55 |
| body | 16–17px | 1.6 |
| `eyebrow` | 12px mono, uppercase | +14% |

Hierarchy pattern for every section: **eyebrow index** (`02 — Selected work`) → **display headline** (one serif word) → **lede** → content.

### 2.3 Spacing, layout, breakpoints
- Container `.shell`: max 1440px, gutter `clamp(20px, 4vw, 56px)`.
- Section rhythm `--section-y`: `clamp(80px, 12vw, 160px)`.
- 12-column grid at `lg`. Common splits: 3/9 (label/content), 5/7 (copy/media), 4/8.
- Breakpoints: `sm 640 · md 768 · lg 1024 · xl 1280 · 2xl 1536 · 3xl 1840`.

### 2.4 Shape, depth, light
- Radii: `xs 4` (code) · `xl 12` (thumbs) · `card 20` · `panel 28` · `full` (buttons, chips).
- Depth comes from **surface steps + hairlines**, not shadows. Shadows only for floating UI: `shadow-float`. Glow only for accent focus: `glow-ion`, `glow-ember`.
- Gradients: radial "light pools" only (accent at 6–18% alpha) behind key sections. No linear rainbow gradients, no gradient text.
- Glass: allowed **only** on floating chrome (header on scroll, Chitti launcher, toasts) with `backdrop-blur` + ≥ 75% opaque fill. Never on content cards.
- Texture: global film grain at 3.5% opacity.

### 2.5 Iconography
- **LIVE:** typographic glyphs for direction (→ ↗ ↓ ←), custom SVGs for a few marks.
- **PROPOSED:** standardize UI icons on `@heroicons/vue` 24/outline (already a dependency, so no new package) at a 1.5px stroke, sized 16/20/24. Arrows stay typographic so they align with the text baseline. No emoji anywhere in UI chrome.

### 2.6 Buttons & states

| Component | Rest | Hover | Active | Focus | Disabled |
|---|---|---|---|---|---|
| `btn-primary` (bone pill) | bone bg, ink text | white | scale .97 | 2px ion outline, 3px offset | 60% opacity |
| `btn-ghost` | hairline border | border bone/40 + 4% fill | scale .97 | same | same |
| `btn-accent` | ion-deep + glow | ion bg | scale .97 | same | same |
| `link-u` | text | underline draws L→R (450ms) | — | underline + outline | — |
| `chip` | mono 11px, hairline | — | — | — | — |

Arrow glyphs inside buttons nudge 3px on hover. Touch targets are ≥ 44px.

---

## 3. Motion system

One curve, one tempo. **LIVE** unless marked.

| Token | Value | Use |
|---|---|---|
| `ease-out` (expo) | `cubic-bezier(.16,1,.3,1)` / GSAP `expo.out` | Everything that enters |
| `ease-in-out` (quart) | `cubic-bezier(.76,0,.24,1)` | Things that travel |
| fast / base / slow | 200 / 450 / 900ms (GSAP .35 / .9 / 1.3s) | Micro / UI / headlines |

| Pattern | Implementation | Rules |
|---|---|---|
| Page transitions | Nuxt `pageTransition` (fade + 14px rise, blur on leave) | **PROPOSED upgrade:** View Transitions API (`experimental.viewTransition`) for a shared-element morph from a project card to its case study, with the current CSS transition as fallback |
| Scroll reveal | `v-reveal` directive (IntersectionObserver + GSAP) | Never hides content already in view at load; one play only |
| Headline reveal | `<SplitWords>` masked word rise | Max one per section; text stays selectable |
| Scroll-scrubbed text | `<ScrubText>` (ScrollTrigger) | Home intro only |
| Image transitions | Scale settle 1.03→1 on hover; blur-to-sharp in lightbox | **PROPOSED:** clip-path wipe reveal for case-study frames |
| Hover | Underline draw, 4–6px translate, 1.03–1.05 media zoom | No rotation, no bounce |
| Cursor | — | **PROPOSED:** a contextual cursor label ("View", "Play", "Drag") on media only, for `pointer: fine`; the native cursor everywhere else |
| Loading | NeuralCore fades from 0.35 → full over 2.4s as the reveal | **PROPOSED:** no blocking preloader (it would hurt LCP). Skeleton shimmer on data panels; first-visit-per-session hero choreography only |
| Cinematic | StoryPlayer (unchanged), letterbox bars on the Story launcher hover | — |
| Micro | Launcher hint text swaps with `ai:react` events; toast rise; burger morph | — |

Guardrails: `prefers-reduced-motion` disables all transforms and loops (LIVE). Intro content has a CSS failsafe that reveals it after 4s. All observers and tweens are killed on unmount. No scroll hijacking, no smooth-scroll library.

---

## 4. 3D strategy

**Principle:** one WebGL context per page, only where it carries meaning.

| Where | What | Purpose | Status |
|---|---|---|---|
| Home hero | **NeuralCore**: GLSL noise-displaced form, fresnel iridescence, contour lines, structured orbit ring | Identity: it *is* Chitti | LIVE |
| `/ask` | **PROPOSED:** NeuralCore "mini" mode as Chitti's avatar; its displacement amplitude maps to state (idle → thinking → answering) | Makes AI state visible (functional, not decorative) | Proposed |
| Featured honours | **PROPOSED:** CSS 3D tilt (max 4°) + light sheen on `pointer: fine` | A tactile, award-plaque feel | Proposed |
| Everywhere else | No WebGL. 2D composition, CSS depth | Performance and focus | — |

**Not using:** TresJS (installed but unnecessary; raw three.js is smaller and already works), WebGPU (no fallback benefit yet), particle fields (they read as decoration).

**Fallback ladder (PROPOSED to formalize):**
1. Full: desktop, WebGL2, DPR ≤ 1.75, 44-detail mesh, 1,600 ring points.
2. Lite: mobile or low `navigator.hardwareConcurrency` (≤ 4): 22-detail, 700 points, DPR 1.25. (Partly LIVE via the mobile check.)
3. Static: no WebGL, context lost, or Save-Data on → a pre-rendered WebP still of the core (generated once) plus the CSS radial light pool.
4. Reduced motion → a single rendered frame, no loop (LIVE).

---

## 5. Page-by-page specification

### Home: "The Observatory" (LIVE)
- **Composition:** full-viewport hero (headline left, core right on desktop; core top, headline bottom on mobile) → 01 Intro (3/9 split, scrubbed statement, live stats) → 02 Work (sticky product stack) → 03 Capabilities (numbered rows) → 04 Recognition (ember band, ledger) → 05 Journey (horizontal snap strip) → 06 Chitti teaser (live prompt form) → 07 Elsewhere (social + gallery) → 08 Close (giant headline).
- **Hierarchy:** headline → core → CTA pair → meta rail.
- **Motion:** headline word rise, staggered intro, core reveal, scrubbed intro text, sticky stacking.
- **Responsive:** the stack becomes plain flow below `lg`; the journey strip is swipeable.

### Work `/projects`: "Product launches" (LIVE)
- Index list → per project: outlined numeral, status chip, headline, browser-frame preview, write-up (7 cols) + stack/timeline/links aside (3 cols), "Ask Chitti about this".
- **PROPOSED:** clip-path reveal on frames; View Transition from home cards.

### About: "The profile" (LIVE)
- Editorial split: headline + drop-cap bio (7) / time-aware portrait (5) → Principles (ember serif, 3 columns) → Toolkit table → Education + Selected work → Connect panel.

### Achievements: "The record" (LIVE)
- Stats → two featured honours (image plaques, ember frame) → year ledger with sticky outlined years → bottom-sheet detail on mobile, centered dialog on desktop.
- **PROPOSED:** CSS 3D tilt plus sheen on the featured plaques.

### Timeline: "The film" (LIVE)
- Cinematic launcher (collage, letterbox bars open on hover) → chronological spine (sticky year left, chapters right, media column at `xl`).

### Gallery: "The archive" (LIVE)
- Rhythmic 12-column grid (7/5 offset, 4/8, 5/7 lifted). Single item = 21:9 hero frame. Lightbox: full-bleed, keyboard and swipe, caption bar.
- **PROPOSED:** contextual "View" cursor; FLIP from thumbnail to lightbox.

### Updates / Now: "The log" (PROPOSED)
- **Concept:** a changelog, not a blog. A mono date column + one-line headline + optional body. The latest entry is large ("Currently: …"), with a pulsing signal dot.
- **Constraint:** `/api/public/updates` currently returns 500 because the table `public.dinesh_updates` doesn't exist. This is a backend/data issue outside scope. The design therefore includes a graceful "Nothing logged yet" state, and the page stays unlinked until you restore the table (or decide to remove the page).

### Ask `/ask`: "Mission control" (LIVE)
- Left rail (identity, retrieval facts, voice toggle) / thread / sticky composer. Empty state with six prompt cards. Visible retrieval steps, progressive answer reveal, source cards, human-fallback card.
- **PROPOSED:** mini NeuralCore avatar reflecting state; copy-answer button; mobile bottom sheet for the rail.

### Contact: "The letter" (LIVE)
- Split: "Say hello." + email/copy + channels / underline-field form with inline errors → success state.

### Admin: "The console" (PARTIAL)
- **LIVE:** ink sidebar, warm-paper workspace, login.
- **PROPOSED:** restyle the CRUD pages with shared primitives: data table (sticky header, status pill Published/Draft, row hover), form field (label above, helper text, error), button set, empty state. **Visual classes only.** No changes to fetch calls, middleware, or the `$fetch('/api/admin/...')` bodies.

---

## 6. Component architecture

```
app/
├─ plugins/motion.ts              v-reveal directive, MOTION tokens, prefersReducedMotion()    LIVE
├─ components/
│  ├─ ui/SplitWords.vue           masked headline reveal                                        LIVE
│  ├─ ui/ScrubText.vue            scroll-scrubbed paragraph                                     LIVE
│  ├─ ui/CursorLabel.vue          contextual media cursor                                       PROPOSED
│  ├─ ui/TiltCard.vue             CSS 3D plaque (pointer:fine only)                             PROPOSED
│  ├─ three/NeuralCore.vue        WebGL core  (+ `variant="mini"` prop, `state` prop)           LIVE / PROPOSED
│  ├─ Portrait.vue, ProfileImage.vue   time-aware portrait system                               LIVE
│  ├─ Header.vue, Footer.vue, AICharacter.vue, GlobalToast.vue                                  LIVE
│  └─ admin/ (DataTable, Field, StatusPill, EmptyState)                                         PROPOSED
├─ composables/usePortrait.ts     portrait selection                                            LIVE
├─ composables/useDeviceTier.ts   full / lite / static decision for 3D                          PROPOSED
└─ utils/media.ts                 cld(), formatters                                             LIVE
```

## 7. Performance strategy
- **LCP:** text-first hero (headline is SSR HTML); portrait AVIF/WebP at 480/960 with `fetchpriority` where above the fold; Cloudinary `f_auto,q_auto,w_*`.
- **JS:** three.js (≈180 KB gzip) only via dynamic import after mount; GSAP/ScrollTrigger loaded lazily inside plugins/components.
- **GPU:** DPR caps, pause off-screen and in hidden tabs, a single context, full disposal.
- **CLS:** fixed aspect ratios on all media; no layout-shifting reveals (transforms and opacity only).
- **INP:** no heavy work on input; passive listeners; pointer smoothing inside rAF.
- **PROPOSED:** a Lighthouse pass on the Vercel preview with targets LCP < 2.5s, CLS < 0.05, INP < 200ms on mobile; `useDeviceTier` static fallback; preconnect to `res.cloudinary.com`.

## 8. Implementation order (for approval)
1. `useDeviceTier` + static NeuralCore fallback image (risk reduction first)
2. Admin CRUD visual primitives + restyle (largest visual inconsistency left)
3. Featured plaque tilt + contextual cursor (desktop only)
4. Chitti mini-core avatar on `/ask`
5. View Transitions (project card → case study) with CSS fallback
6. Updates/Now log design (renders only once the backend table exists)
7. Icon standardization (heroicons outline)
8. Lighthouse + responsive QA on the Vercel preview, fix findings

## 9. Risks & compatibility
| Risk | Mitigation |
|---|---|
| View Transitions are Chromium/Safari-only and experimental in Nuxt | Feature-detect; the CSS transition remains the default |
| A second WebGL context on `/ask` (mini core) | Only one per page: home and ask never coexist; dispose on route leave |
| Admin restyle touching logic by accident | Template-class edits only; diff-check every admin page's `<script>` stays identical |
| `/updates` backend table missing | Out of scope; page stays unlinked |
| Cursor effects on touch/hybrid devices | Gate on `(hover: hover) and (pointer: fine)` |
| ScrollTrigger plus sticky stacking on Safari | Already uses native `position: sticky`; ScrollTrigger only for text scrub |
| Fontshare availability | `font-display: swap` + Inter fallback stack |
