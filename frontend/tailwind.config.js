/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#6441a5',
        dark: '#0e0e10',
        surface: '#18181b',
        border: '#2d2d2f',
      },
    },
  },
  plugins: [],
}
