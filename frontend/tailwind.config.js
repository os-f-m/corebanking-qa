/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['IBM Plex Sans', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'monospace'],
      },
      colors: {
        navy: {
          DEFAULT: '#0f1f3d',
          700: '#243f7a',
          800: '#1a3060',
        },
        gold: {
          DEFAULT: '#d4a017',
          light: '#f0c040',
        },
      },
    },
  },
  plugins: [],
};
