/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"IBM Plex Sans"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        serif: ['"IBM Plex Serif"', 'Georgia', 'serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      colors: {
        graphite: {
          950: '#0f0f10',
          900: '#141415',
          800: '#19191b',
          700: '#232325',
          600: '#2e2e32',
          400: '#85858b',
          300: '#a1a1a6',
          100: '#ededed',
        },
        amber: {
          400: '#f59e0b',
          500: '#d97706',
        }
      },
    },
  },
  plugins: [],
};
