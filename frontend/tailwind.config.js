/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  corePlugins: {
    preflight: false, // Don't reset global styles — let existing index.css handle it
  },
  theme: {
    extend: {
      fontFamily: {
        kanit: ['Kanit', 'sans-serif'],
      },
      colors: {
        primary: '#004ac6',
        'primary-container': '#2563eb',
        surface: '#fcf9f8',
        'surface-container-low': '#f6f3f2',
        'surface-container': '#f0edec',
        'on-surface': '#1c1b1b',
        'outline-variant': '#c3c6d7',
      },
    },
  },
  plugins: [],
}
