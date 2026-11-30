/**
 * Motion system
 * -------------
 * `v-reveal`: scroll-triggered entrance, shared easing and timing across the site.
 *
 *   <div v-reveal />                            fade + rise
 *   <div v-reveal="{ delay: 0.1 }" />
 *   <ul v-reveal="{ stagger: '[data-r]' }" />   staggers matching children instead of the element itself
 *   <img v-reveal="{ y: 0, scale: 1.06 }" />    settle-in for media
 *
 * Rules:
 *  - SSR renders content visible. We only hide elements that are *below the fold* at mount,
 *    so nothing visible ever flashes out.
 *  - Reduced motion → no-op.
 *  - Observers and tweens are torn down on unmount.
 */
import type { Directive } from 'vue'

type RevealOptions = {
  delay?: number
  y?: number
  scale?: number
  duration?: number
  stagger?: string
  each?: number
}

type RevealEl = HTMLElement & { __reveal?: { io?: IntersectionObserver; tween?: { kill: () => void } } }

export const MOTION = {
  ease: 'expo.out',
  easeInOut: 'power4.inOut',
  fast: 0.35,
  base: 0.9,
  slow: 1.3,
} as const

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export default defineNuxtPlugin(async (nuxtApp) => {
  // Server: register a no-op directive so templates resolve during SSR.
  if (import.meta.server) {
    nuxtApp.vueApp.directive('reveal', { getSSRProps: () => ({}) })
    return
  }

  const { default: gsap } = await import('gsap')

  const reveal: Directive<RevealEl, RevealOptions | undefined> = {
    mounted(el, binding) {
      if (prefersReducedMotion()) return
      const o = binding.value || {}
      const targets: HTMLElement[] = o.stagger
        ? Array.from(el.querySelectorAll<HTMLElement>(o.stagger))
        : [el]
      if (!targets.length) return

      const rect = el.getBoundingClientRect()
      const alreadyVisible = rect.top < window.innerHeight * 0.92 && rect.bottom > 0
      if (alreadyVisible) return

      const from = {
        opacity: 0,
        y: o.y ?? 28,
        scale: o.scale ?? 1,
      }
      gsap.set(targets, from)

      const io = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          io.disconnect()
          el.__reveal!.tween = gsap.to(targets, {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: o.duration ?? MOTION.base,
            delay: o.delay ?? 0,
            ease: MOTION.ease,
            stagger: o.stagger ? (o.each ?? 0.08) : 0,
            clearProps: 'transform,opacity',
          })
        }
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 })

      el.__reveal = { io }
      io.observe(el)
    },
    beforeUnmount(el) {
      el.__reveal?.io?.disconnect()
      el.__reveal?.tween?.kill()
    },
  }

  nuxtApp.vueApp.directive('reveal', reveal)
})
