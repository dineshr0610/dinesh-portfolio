/** @type {import('tailwindcss').Config} */
// Design tokens live in two places that mirror each other:
//   - app/assets/css/tailwind.css  → CSS custom properties (for hand-written CSS, shaders, GSAP)
//   - this file                    → Tailwind utilities
// Keep them in sync when changing a value.
export default {
  content: [
    "./app/components/**/*.{vue,js,ts}",
    "./app/layouts/**/*.{vue,js,ts}",
    "./app/pages/**/*.{vue,js,ts}",
    "./app/app.vue",
    "./app/plugins/**/*.{js,ts}",
    "./app/utils/**/*.{js,ts}",
    "./app/*.vue",
    "./content/**/*.md"
  ],
  theme: {
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
      '2xl': '1536px',
      '3xl': '1840px',
    },
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['"Clash Display"', 'Inter', 'ui-sans-serif', 'sans-serif'],
        serif: ['"Instrument Serif"', 'ui-serif', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        // Surfaces (darkest → lightest)
        ink: {
          0: '#06070B',
          1: '#0B0D14',
          2: '#11141D',
          3: '#191D29',
        },
        // Foreground
        bone: {
          DEFAULT: '#ECE8E1',
          dim: '#A9A6A0',   // secondary text (AA on ink-0 at body sizes)
          faint: '#7D7B77', // meta text, large/uppercase only
        },
        // Accents
        ion: {
          DEFAULT: '#8E94FF',
          deep: '#5B5FEF',
          glow: '#B9BCFF',
        },
        ember: {
          DEFAULT: '#FFB46B',
          deep: '#E8873A',
        },
        signal: '#7CF2C4',
        // Legacy scales kept for admin pages
        brand: {
          50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8',
          500: '#6366f1', 600: '#4f46e5', 700: '#4338ca', 800: '#3730a3', 900: '#312e81', 950: '#1e1b4b',
        },
        dark: { 900: '#0f172a', 800: '#1e293b', 700: '#334155' },
      },
      borderColor: {
        line: 'rgba(236, 232, 225, 0.08)',
        'line-strong': 'rgba(236, 232, 225, 0.16)',
      },
      fontSize: {
        // Fluid editorial scale
        'eyebrow': ['0.75rem', { lineHeight: '1rem', letterSpacing: '0.14em' }],
        'display-sm': ['clamp(2.25rem, 4.5vw, 3.5rem)', { lineHeight: '1', letterSpacing: '-0.02em' }],
        'display-md': ['clamp(2.75rem, 6.5vw, 5.5rem)', { lineHeight: '0.95', letterSpacing: '-0.03em' }],
        'display-lg': ['clamp(3.25rem, 9vw, 8.5rem)', { lineHeight: '0.9', letterSpacing: '-0.035em' }],
        'lede': ['clamp(1.125rem, 1.6vw, 1.375rem)', { lineHeight: '1.55' }],
      },
      borderRadius: {
        'xs': '4px',
        'card': '20px',
        'panel': '28px',
      },
      boxShadow: {
        'float': '0 24px 80px -24px rgba(0, 0, 0, 0.7)',
        'glow-ion': '0 0 0 1px rgba(142, 148, 255, 0.25), 0 20px 60px -20px rgba(91, 95, 239, 0.45)',
        'glow-ember': '0 0 0 1px rgba(255, 180, 107, 0.25), 0 20px 60px -20px rgba(232, 135, 58, 0.4)',
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        'in-out-quart': 'cubic-bezier(0.76, 0, 0.24, 1)',
      },
      transitionDuration: {
        '250': '250ms',
        '400': '400ms',
        '600': '600ms',
        '900': '900ms',
      },
      zIndex: {
        'raised': '10',
        'sticky': '40',
        'header': '50',
        'float': '60',
        'overlay': '80',
        'modal': '90',
        'toast': '100',
      },
      maxWidth: {
        'shell': '1440px',
        'prose': '68ch',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'float': 'float 6s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        slideUp: { '0%': { opacity: '0', transform: 'translateY(10px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        float: { '0%, 100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
      },
    },
  },
  plugins: [],
}
