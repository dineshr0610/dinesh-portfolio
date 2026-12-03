// nuxt.config.ts
import { defineNuxtConfig } from 'nuxt/config'
import { resolve } from 'path'

export default defineNuxtConfig({
  compatibilityDate: '2026-02-13',
  ssr: true,

  future: {
    compatibilityVersion: 4,
  },


  srcDir: 'app',

  // View Transitions API where supported (Chromium, Safari 18+). Other browsers keep the CSS page transition.
  experimental: {
    viewTransition: true,
  },

  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      title: 'Dinesh R — Frontend & Applied AI Engineer',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'description', content: 'Dinesh R — frontend engineer and M.Tech CSE student building web products with an AI core.' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
        { name: 'theme-color', content: '#06070B' },

        // Open Graph
        { property: 'og:title', content: 'Dinesh R — Portfolio' },
        { property: 'og:description', content: 'Frontend engineer building web products with an AI core.' },
        { property: 'og:type', content: 'website' },
        { property: 'og:image', content: '/images/og-image.png' },
        { property: 'og:site_name', content: 'Dinesh R' },

        // Twitter
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'Dinesh R — Portfolio' },
        { name: 'twitter:description', content: 'Frontend engineer building web products with an AI core.' },
        { name: 'twitter:image', content: '/images/og-image.png' },

        { name: 'author', content: 'Dinesh R' }
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        // Fonts — one Google request + Fontshare for Clash Display
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'preconnect', href: 'https://api.fontshare.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Inter:wght@300..700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&display=swap' },
        { rel: 'stylesheet', href: 'https://api.fontshare.com/v2/css?f[]=clash-display@400,500,600&display=swap' }
      ],
      script: [
        // Marks JS as available so intro animations can start hidden without hiding content for no-JS visitors.
        { innerHTML: "document.documentElement.classList.add('js')", tagPosition: 'head' }
      ]
    }
  },

  modules: [
    '@nuxtjs/tailwindcss',
    '@nuxt/content',
    '@nuxtjs/supabase'
  ],

  supabase: {
    redirect: false,
    key: process.env.SUPABASE_ANON_KEY
  },

  css: [
    '~/assets/css/tailwind.css'
  ],

  postcss: {
    plugins: {
      tailwindcss: {},
      autoprefixer: {}
    }
  },

  runtimeConfig: {
    // ==============================
    // 🔐 SERVER-ONLY CONFIG (SECURE)
    // ==============================
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,

    // EmailJS (server templates)
    EMAILJS_SERVICE_ID: process.env.EMAILJS_SERVICE_ID || 'service_uqr7bau',
    EMAILJS_TEMPLATE_CONTACT: process.env.EMAILJS_TEMPLATE_CONTACT || process.env.EMAILJS_ADMIN_TEMPLATE_ID || 'template_ykdoosr',
    EMAILJS_TEMPLATE_AUTOREPLY: process.env.EMAILJS_TEMPLATE_AUTOREPLY || process.env.EMAILJS_USER_TEMPLATE_ID || 'template_7jt4rmf',
    EMAILJS_PUBLIC_KEY: process.env.EMAILJS_PUBLIC_KEY || 'KgxuGl9u3L8YeZd72',
    EMAILJS_PRIVATE_KEY: process.env.EMAILJS_PRIVATE_KEY,
    CONTACT_RECEIVER_EMAIL: process.env.CONTACT_RECEIVER_EMAIL || 'dinesh2370049@ssn.edu.in',

    // Cloudinary multi-account: AES-256-GCM key for API secrets stored in Supabase.
    // SERVER-ONLY: never move into `public`. Intentionally empty here so the value is never
    // baked into build output; Nuxt fills it at RUNTIME from the env var NUXT_CLOUDINARY_MASTER_KEY.
    CLOUDINARY_MASTER_KEY: '',

    // Optional admin allowlist override (comma-separated), from env NUXT_ADMIN_EMAILS at runtime.
    // Empty = the built-in list in server/utils/admin.ts.
    ADMIN_EMAILS: '',

    // Chitti Voice: externally hosted voice service (server-only). Set NUXT_VOICE_API_URL / NUXT_VOICE_API_TOKEN.
    // Empty = voice falls back to the browser's speech engine.
    VOICE_API_URL: '',
    VOICE_API_TOKEN: '',
    VOICE_TIMEOUT_MS: '', // optional (NUXT_VOICE_TIMEOUT_MS), default 25000, clamped 3000–55000

    // Backward-compatible aliases
    EMAILJS_ADMIN_TEMPLATE_ID: process.env.EMAILJS_ADMIN_TEMPLATE_ID || process.env.EMAILJS_TEMPLATE_CONTACT || 'template_ykdoosr',
    EMAILJS_USER_TEMPLATE_ID: process.env.EMAILJS_USER_TEMPLATE_ID || process.env.EMAILJS_TEMPLATE_AUTOREPLY || 'template_7jt4rmf',

    // ==============================
    // 🌐 CLIENT-ONLY CONFIG
    // (Contact page EmailJS)
    // ==============================
    public: {
      emailjsService: 'service_uqr7bau',
      emailjsPublic: 'KgxuGl9u3L8YeZd72',
      emailjsAdminTemplate: 'template_ykdoosr',
      emailjsUserTemplate: 'template_7jt4rmf',
      supabaseUrl: process.env.SUPABASE_URL
    }
  },

  vite: {
    resolve: {
      alias: {
        // assets alias removed as it is now in app/assets which is covered by ~
      }
    }
  }
})




