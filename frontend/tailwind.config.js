/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      colors: {
        aegis: {
          bg: '#030712',
          navy: '#060D1F',
          panel: '#0A1428',
          cyan: '#22D3EE',
          blue: '#3B82F6',
        },
      },
      boxShadow: {
        glow: '0 0 24px -4px rgba(34, 211, 238, 0.25)',
        'glow-red': '0 0 24px -4px rgba(244, 63, 94, 0.35)',
        'glow-amber': '0 0 24px -4px rgba(245, 158, 11, 0.3)',
      },
    },
  },
  plugins: [],
};
