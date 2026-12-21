/** @type {import('tailwindcss').Config} */
// Colours are CSS variables defined in src/styles.css, so light and dark mode
// share the same class names (bg-paper, text-ink, border-line, ...).
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    // One shape rule: everything is square, only avatars and spinners are round.
    borderRadius: { none: '0', DEFAULT: '0', sm: '0', md: '0', lg: '0', xl: '0', full: '9999px' },
    extend: {
      colors: {
        paper: v('paper'),
        panel: v('panel'),
        ink: v('ink'),
        mute: v('mute'),
        line: v('line'),
        accent: v('accent'),
        'on-accent': v('on-accent'),
        ok: v('ok'),
        bad: v('bad'),
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', 'sans-serif'],
        body: ['Archivo', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
