/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#050B16',
          900: '#0A1628',
          850: '#0E1D35',
          800: '#112240',
          700: '#1A315A',
        },
        royal: {
          500: '#2563EB',
          600: '#1D4ED8',
          700: '#1E40AF',
        },
        cyanx: {
          300: '#67E8F9',
          400: '#22D3EE',
          500: '#06B6D4',
          600: '#0891B2',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        glass: '0 10px 35px -10px rgba(5, 11, 22, 0.16)',
        'glass-dark': '0 16px 40px -12px rgba(0, 0, 0, 0.5)',
        glow: '0 0 28px rgba(6, 182, 212, 0.28)',
        'nav-mobile': '0 -8px 30px rgba(5, 11, 22, 0.12)',
      },
      backgroundImage: {
        'grid-subtle':
          'radial-gradient(circle at 1px 1px, rgba(148, 163, 184, 0.14) 1px, transparent 0)',
      },
    },
  },
  plugins: [],
};
