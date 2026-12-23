/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist Variable', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        teal: {
          50: '#faf5fb',
          100: '#f5eaf8',
          200: '#e6cced',
          600: '#9351a3',
          700: '#82448f',
          800: '#682e78',
          900: '#50265d',
        },
      },
    },
  },
  plugins: [],
};
