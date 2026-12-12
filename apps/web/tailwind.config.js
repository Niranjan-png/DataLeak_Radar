/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B1020',
        sidebar: '#0E1527',
        surface: '#121C30',
        elevated: '#18243A',
        accent: {
          primary: '#4F8CFF',
          hover: '#3B7BF2',
          secondary: '#38BDF8',
        },
        ink: {
          primary: '#E8EDF5',
          secondary: '#94A3B8',
          muted: '#64748B',
        },
        border: {
          subtle: '#26344B',
          strong: '#334663',
        },
        severity: {
          critical: '#EF4444',
          high: '#F97316',
          medium: '#EAB308',
          low: '#22C55E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
};
