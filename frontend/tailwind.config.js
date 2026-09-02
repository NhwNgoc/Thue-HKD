/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        zalo: {
          blue: '#0068FF',
          light: '#E5EFFF',
          dark: '#0052CC',
        },
        tax: {
          safe: '#10B981',    // < 70%
          watch: '#F59E0B',   // 70 - 90%
          warn: '#F97316',    // 90 - 100%
          danger: '#EF4444',  // > 100%
        }
      }
    },
  },
  plugins: [],
}

