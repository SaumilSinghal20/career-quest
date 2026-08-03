/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'cq-paper': '#f4f1e8',
        'cq-ink': '#101827',
        'cq-lime': '#d7f264',
        'cq-blue': '#2563eb',
        'cq-orange': '#ff6b4a',
        'cq-yellow': '#ffd166',
      },
    },
  },
  plugins: [],
};
