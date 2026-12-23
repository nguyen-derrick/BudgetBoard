/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--s-bg)',
        panel: 'var(--s-panel)',
        well: 'var(--s-well)',
        edge: 'var(--s-edge)',
        ink: 'var(--s-ink)',
        dim: 'var(--s-dim)',
        good: 'var(--s-good)',
        warn: 'var(--s-warn)',
        bad: 'var(--s-bad)',
        brand: 'var(--brand)',
      },
    },
  },
  plugins: [],
};
