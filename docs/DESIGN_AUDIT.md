# Design & Frontend Audit

_Audit date: 2026-11-30 · Scope: everything under `app/`, `nuxt.config.ts`, `tailwind.config.js`, `public/`. The backend (`server/`, `supabase/`) was read only to learn data shapes. It was not changed._

---

## 1. Existing architecture

| Layer | Implementation |
|---|---|
| Framework | Nuxt 4.2 (compat v4, `srcDir: app`), Vue 3.5, SSR on, Nitro 2.12 |
| Styling | `@nuxtjs/tailwindcss` (Tailwind 3), one global sheet `app/assets/css/tailwind.css`, lots of per-page scoped CSS |
| Data | Supabase via server routes (`/api/projects`, `/api/public/*`, `/api/achievements`, `/api/social-highlights`). Pages read them with `useFetch`/`useAsyncData`/`$fetch` |
| AI | `/api/ask` (RAG over Supabase pgvector + OpenRouter). The UI is `pages/ask.vue` + `components/ai/*` |
| Contact | `/api/contact` → `server/utils/email.ts` (EmailJS server SDK) |
| Admin | `layouts/admin.vue` + `middleware/admin.ts` + about 25 CRUD pages under `pages/admin/**`, light gray theme |
| Motion | GSAP 3.15 (StoryPlayer, HeroScene entrance), CSS keyframes per page, `vanilla-tilt` on gallery |
| 3D | Raw Three.js 0.184 in `components/three/scenes/HeroScene.vue`. `@tresjs/*` is installed but **unused** |
| Audio | `composables/useCinematicAudio.ts` + `utils/sfx-library.ts` + `/public/content/audio/**` (StoryPlayer only) |
| Deploy | Vercel (Nitro auto-preset). Env vars: Supabase, OpenRouter, EmailJS |

Real content (from the live API): 3 projects, 9 timeline events, 10 achievements, 2 social embeds, 1 gallery item. Most media is hosted on Cloudinary.

## 2. Pages and responsibilities

| Route | Responsibility | Data |
|---|---|---|
| `/` | Hero + 3D scene, featured projects, timeline, achievements, social carousel, gallery peek, CTA with a Spline iframe | projects, timeline, achievements, gallery, social |
| `/about` | Bio, skills chips, education, **all projects + project modal** | projects |
| `/achievements` | Year-grouped grid + detail modal (markdown) | achievements |
| `/timeline` | Year-grouped list + **StoryPlayer** (cinematic GSAP + audio) | timeline |
| `/gallery` | Masonry + lightbox + StoryPlayer ("gallery" audio mode) | gallery |
| `/ask` | Single question/answer AI UI, voice output, email fallback, related "proof" cards | `/api/ask` |
| `/contact` | Form → `/api/contact` (honeypot + validation) | — |
| `/updates` | Legacy page. Not linked in the nav | updates |
| `/admin/**` | Content management (auth-guarded) | admin APIs |

There is **no dedicated projects page**. Projects are buried at the bottom of About.

## 3. Visual design weaknesses

1. **No art direction.** Every section is the same `bg-white/[0.03] border-white/[0.06] rounded-2xl` card. Home, About, Achievements, Timeline and Contact look interchangeable.
2. **Typography has no hierarchy or voice.** Fonts are loaded three ways (Inter + Outfit via Google, Clash Display via Fontshare, Montserrat/Open Sans/Caveat inside StoryPlayer). Tailwind's `font-display` maps to Outfit, but `.font-display` in CSS overrides it to Clash. Headlines are generic `font-black` sans.
3. **Emoji as iconography** (🚀 ⏳ 🏆 📸 🤖 ⚡ 🎓) reads as template work, not as a designed system.
4. Indigo-on-indigo palette with no secondary accent. Nothing signals prestige (achievements) or warmth (about).
5. About page social buttons use `bg-white` with `text-slate-700`, which clashes on the dark theme. Its resume button is `bg-slate-900` on a near-identical background.
6. `prose` / `prose-invert` classes are used for markdown (`ask`, `achievements`, `about` modal), but `@tailwindcss/typography` is **not installed**, so rich text renders unstyled.
7. Toasts are flat saturated green/red rectangles, off-brand.

## 4. UX problems

- **The footer is never rendered.** `Footer.vue` exists, but no layout includes it, so there's no site footer anywhere.
- The home "View All" and "Details" links for projects point to `/about#project-<id>`, an anchor that doesn't exist.
- The AI page holds only **one** answer at a time. Asking again wipes the previous answer, so there's no conversation feel and no suggested prompts.
- The project and achievement modals don't trap focus, and the about modal uses a plain inline handler for Escape.
- Gallery "AI Insight" and "Story" texts are fabricated from the title/description, which is noisy filler.
- The floating "Ask Chitti" pill also shows on `/ask` itself, where it's redundant.

## 5. Responsive problems

- The home social carousel forces `min-h-[780px]`, leaving a huge empty block on mobile and desktop.
- The hero portrait card and the 3D scene fight for the same column on tablets.
- On the timeline, sticky year headings sit at `top-20`, which overlaps the 72px header.
- Gallery lightbox nav buttons are `fixed` over the media on small screens.

## 6. Performance bottlenecks

| Issue | Impact |
|---|---|
| `public/images/profile.jpeg` is **2.3 MB, 2772×4160**, loaded eagerly in the hero | Dominates LCP |
| The hero canvas is `absolute inset-0` of the **entire home section** (thousands of px tall), so it renders a full-page WebGL canvas at up to 2× DPR, forever | GPU cost, battery drain, visual bug |
| HeroScene keeps rendering when off-screen or in a background tab (no IntersectionObserver or visibility pause) | Wasted frames |
| `console.log` on every resize in HeroScene | Noise |
| Spline iframe (`my.spline.design`) on the home page | Heavy third-party JS and WebGL, a second GL context |
| Cloudinary images are requested at original size, with no `f_auto,q_auto,w_` transforms | Large image payloads |
| Fonts from three providers, plus `@import` inside a scoped StoryPlayer style | Render-blocking chains, FOUT |
| `gallery.vue` adds a `keydown` listener that's never removed, and VanillaTilt instances are never destroyed | Memory leak across navigations |
| `@tresjs/core`, `@tresjs/cientos` installed but unused | Install weight only (tree-shaken) |

## 7. Accessibility issues

- No skip link. Most `target="_blank"` links lack `rel="noopener"`.
- Icon-only buttons in StoryPlayer, the gallery and the social carousel mostly have labels, but the about modal's close button doesn't.
- Contact inputs report errors only via toast. There's no inline, field-associated error text (`aria-describedby`, `aria-invalid`).
- Several text tokens (`text-slate-500` on `#0b0f1a` at 10–11px) fail WCAG AA contrast.
- Global `prefers-reduced-motion` rules are duplicated, and they don't stop the WebGL loop.

## 8. Animation problems

- Animations are per-page CSS keyframes with different durations and easings (0.5s to 0.8s, `ease-out`). There's no shared motion language.
- Infinite "float", "bounce-slow" and "pulse" loops on hero elements feel cheap and pull the eye.
- Nothing reveals on scroll. Everything animates at load time, including content far below the fold.
- No page transitions between routes.

## 9. 3D implementation problems

- The hero scene has many unrelated primitives: a particle field, a network graph, spheres, an icosahedron "head", two torus rings, a glow shell and random tubes. They compete, have no single focal point, and the random tubes differ on every load.
- The canvas bleeds behind all home content (see §6), producing giant purple orbs behind the project and achievement cards.
- No pause when off-screen, no DPR cap on mobile, no `webglcontextlost` handling.
- The scene background is an opaque color, so it can't blend with the CSS atmosphere.

## 10. Major improvement opportunities

1. **One signature 3D object:** a shader-driven "neural core", a noise-displaced form with fresnel iridescence and a thin orbital data ring. It's confined to the hero, reacts to pointer and scroll, and pauses off-screen. It represents Chitti, the AI built into the site.
2. **Editorial type system:** Clash Display for headlines, Instrument Serif italic for emphasis, Inter for body, JetBrains Mono for technical metadata.
3. **A dedicated `/projects` page** presenting each project as a product case study.
4. **Per-page personality** on one shared token system: Home is cinematic, About editorial, Projects product-showcase, Achievements prestige with an ember accent, Timeline narrative, Gallery asymmetric editorial, AI product-grade, Contact intimate.
5. **A shared motion system:** a `v-reveal` directive (GSAP ScrollTrigger), masked word reveals for headlines, one easing curve, route transitions, and reduced-motion fallbacks.
6. **Media pipeline:** a Cloudinary transform helper plus responsive WebP/AVIF portraits generated locally.

## 11. Deployment risks

- `@nuxtjs/supabase` reads `SUPABASE_ANON_KEY` at build time. It's unchanged, but it must stay set on Vercel.
- `gsap/ScrollTrigger` must be registered only on the client. Using it in setup code without `import.meta.client` guards would break SSR.
- Three.js must stay dynamically imported in `onMounted` (as now) to avoid SSR evaluation and keep it out of the entry chunk.
- The OG image meta uses `/public/images/...`, which isn't a valid public URL (should be `/images/...`), so social previews are broken.

## 12. Recommended redesign strategy

Frontend only, incremental, and verified each phase. See `docs/REDESIGN_ROADMAP.md`.

1. Tokens + fonts + motion utilities first, so every page shares one language.
2. Home hero + new 3D core (highest impact, and it fixes the GPU bug).
3. Rebuild each public page around its own personality, keeping every data call, API body and feature.
4. Shell: header, footer (actually rendered), floating AI pill, page transitions.
5. Admin: restyle the shell only. No changes to auth, middleware or API calls.
6. Performance + a11y pass, production build, browser QA at desktop and mobile widths.
