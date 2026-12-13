import type { Config } from 'tailwindcss';

/**
 * FitTrack design tokens.
 *
 * Direction: high-density pro tool, dark. Warm-neutral charcoal surfaces,
 * 1px hairlines instead of shadows, and ONE accent (coral red) reserved
 * for primary actions, selection and "today". Everything else is neutral.
 *
 * The `primary` scale is the accent. Swap it here and the whole app follows.
 */
const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    // Tighter corners across the app: hairline UI reads sharper than pill UI.
    borderRadius: {
      none: '0',
      sm: '6px',
      DEFAULT: '8px',
      md: '10px',
      lg: '14px',
      xl: '16px',
      '2xl': '20px',
      '3xl': '28px',
      full: '9999px',
    },
    extend: {
      colors: {
        // Signal vermilion — the single accent.
        primary: {
          50: '#fff0f1',
          100: '#ffd9dc',
          200: '#ffb3b9',
          300: '#ff8a94',
          400: '#ff4d5a', // core accent
          500: '#f23645',
          600: '#d02534',
          700: '#a01a27',
          800: '#6b121a',
          900: '#3a0a0e',
        },
        // Legacy alias: older screens use `accent-*` for a secondary hue.
        // Mapped to a cool neutral so it never competes with the accent.
        accent: {
          50: '#f4f6f8',
          100: '#e6eaee',
          200: '#cfd6dd',
          300: '#b4bec8',
          400: '#98a4b1',
          500: '#7d8996',
          600: '#646f7b',
          700: '#4d565f',
          800: '#363c43',
          900: '#23272b',
        },
        // Surfaces — warm charcoal, each step a quiet tonal shift.
        surface: {
          base: '#000000',   // page
          900: '#0a0a0a',    // shell / sidebar
          800: '#141414',    // panels
          700: '#1c1c1e',    // raised / hover
          600: '#242426',    // inputs, pressed
          500: '#323235',    // strong fill
          border: '#1f1f21',          // hairline
          'border-strong': '#2e2e32', // controls
        },
        ink: {
          DEFAULT: '#ffffff',
          muted: '#a3a3aa',
          subtle: '#72727a',
          dim: '#47474d',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      fontSize: {
        // A deliberate small scale for dense UI.
        '2xs': ['10.5px', { lineHeight: '14px', letterSpacing: '0.06em' }],
      },
      // Legacy shadow keys kept so existing classes don't break — all flat now.
      boxShadow: {
        'glow-lime': '0 0 0 1px rgba(255,77,90,0.35)',
        'glow-lime-sm': '0 0 0 1px rgba(255,77,90,0.25)',
        'glow-lime-lg': '0 0 0 1px rgba(255,77,90,0.45)',
        'glow-cyan': '0 0 0 1px rgba(255,255,255,0.10)',
        'glow-cyan-sm': '0 0 0 1px rgba(255,255,255,0.08)',
        'card-dark': 'none',
        'card-elevated': '0 8px 24px -12px rgba(0,0,0,0.6)',
        'inner-glow': 'inset 0 1px 0 rgba(255,255,255,0.03)',
        pop: '0 0 0 1px #2e2e32, 0 12px 32px -12px rgba(0,0,0,0.7)',
      },
      // Legacy gradient keys kept, flattened to solid fills.
      backgroundImage: {
        'lime-gradient': 'linear-gradient(#ff4d5a, #ff4d5a)',
        'lime-gradient-subtle': 'linear-gradient(rgba(255,77,90,0.10), rgba(255,77,90,0.10))',
        'cyan-gradient': 'linear-gradient(#98a4b1, #98a4b1)',
        'dark-radial': 'none',
        'hero-gradient': 'none',
        'card-gradient': 'none',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0', transform: 'translateY(4px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'slide-in': { from: { opacity: '0', transform: 'translateX(-6px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
        'pulse-glow': { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.55' } },
        shimmer: { from: { backgroundPosition: '200% 0' }, to: { backgroundPosition: '-200% 0' } },
      },
      animation: {
        'fade-in': 'fade-in 0.18s ease-out',
        'slide-in': 'slide-in 0.18s ease-out',
        'pulse-glow': 'pulse-glow 2s ease-in-out infinite',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
