/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        brand: {
          50: '#EEF0FF', 100: '#E0E3FF', 200: '#C5CAFF', 300: '#A3A8FD', 400: '#7F7FF8',
          500: '#5B57F0', 600: '#4A3FE0', 700: '#3D32C4', 800: '#2F289B', 900: '#1E1A63', 950: '#120F3D',
        },
        lime: { 400: '#B6F24B', 500: '#9BE22C' },
      },
      boxShadow: { card: '0 1px 2px rgba(16,16,40,.06), 0 8px 24px -12px rgba(16,16,40,.18)' },
    },
  },
  plugins: [],
}
