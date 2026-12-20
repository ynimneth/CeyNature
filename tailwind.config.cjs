/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./frontend/index.html', './frontend/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: '#123D35',
        ivory: '#FAF8F3',
        lime: '#D4E86B',
        sage: '#E4EDE4',
        charcoal: '#172420',
        nature: '#38624B',
        gold: '#D6AD65',
      },
      fontFamily: {
        display: ['Playfair Display', 'Georgia', 'serif'],
        sans: ['Inter', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
