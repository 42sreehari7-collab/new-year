import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        midnight: {
          950: '#03050C',
          900: '#050918',
          800: '#0A122A',
          700: '#101B3D',
          600: '#182857',
        },
        gold: {
          100: '#FDF6DC',
          200: '#F9E7AD',
          300: '#F3D274',
          400: '#E5BE4E',
          500: '#D4AF37',
          600: '#B59024',
          700: '#8F6F16',
        },
        ivory: '#F7F3E8',
      },
      fontFamily: {
        display: ['var(--font-cinzel)', 'Georgia', 'serif'],
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'ui-monospace', 'monospace'],
      },
      backgroundImage: {
        'gold-gradient':
          'linear-gradient(135deg, #FCEAA7 0%, #D4AF37 45%, #F6DD88 72%, #A87E1A 100%)',
        'midnight-radial':
          'radial-gradient(ellipse at 50% 0%, rgba(28, 48, 108, 0.45) 0%, rgba(5, 9, 24, 0.92) 55%, #03050C 100%)',
      },
      boxShadow: {
        'gold-glow': '0 0 35px rgba(212, 175, 55, 0.25), 0 0 80px rgba(212, 175, 55, 0.08)',
        'gold-strong': '0 0 45px rgba(243, 210, 116, 0.42), 0 0 110px rgba(212, 175, 55, 0.18)',
        card: '0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
      },
      animation: {
        shimmer: 'shimmer 3.2s linear infinite',
        float: 'float 6s ease-in-out infinite',
        'pulse-gold': 'pulseGold 2.8s ease-in-out infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        pulseGold: {
          '0%, 100%': { boxShadow: '0 0 22px rgba(212, 175, 55, 0.25)' },
          '50%': { boxShadow: '0 0 42px rgba(243, 210, 116, 0.5)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
