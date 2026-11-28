import type { Config } from 'tailwindcss';
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#F5F0FC', 100: '#E9DDF8', 200: '#D3BCF0', 500: '#7E4CC0', 600: '#6B3AAD', 700: '#5A2D94', 800: '#452172', 900: '#2E1550' },
        accent: { 50: '#FFF3E8', 100: '#FFE2C7', 400: '#F59A4A', 500: '#E8792B', 600: '#C9611A' },
        cream: { DEFAULT: '#FBF6EC', 100: '#F5EDDC', 200: '#EADFC6' },
        ink: { DEFAULT: '#2A2420', soft: '#6B6158' },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'Inter', 'system-ui', 'sans-serif'],
        en: ['Inter', '"IBM Plex Sans Arabic"', 'system-ui', 'sans-serif'],
      },
      borderRadius: { card: '1.25rem' },
      boxShadow: { card: '0 1px 2px rgba(42,36,32,.06), 0 4px 16px rgba(42,36,32,.06)' },
    },
  },
  plugins: [],
} satisfies Config;
