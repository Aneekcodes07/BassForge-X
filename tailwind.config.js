/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./src/popup/index.html",
    "./src/popup/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          50: '#f4f5f6',
          100: '#e9ebed',
          200: '#c8cbd0',
          300: '#a7acb4',
          400: '#656c7a',
          500: '#232d40',
          600: '#1f293a',
          700: '#1a2230',
          800: '#151b27',
          900: '#0b0e14',
          950: '#07090d',
        },
        gold: {
          50: '#fdfbf7',
          100: '#fbf7ee',
          200: '#f5ea9f',
          300: '#eedc81',
          400: '#e8cf63',
          500: '#d4af37', // metallic gold
          600: '#be9b31',
          700: '#9f8229',
          800: '#7f6821',
          900: '#3f3410',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'premium': '0 4px 30px rgba(0, 0, 0, 0.4)',
        'inner-dark': 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.6)',
      }
    },
  },
  plugins: [],
}
