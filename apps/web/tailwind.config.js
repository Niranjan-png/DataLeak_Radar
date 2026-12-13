/**
 * DataLeak Radar design tokens — "Molten" identity.
 * Hot yellow on near-black, with severity colours reserved for security meaning.
 * Every page consumes these semantic names, so changing a value here reskins the app.
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#090909',
        sidebar: '#0C0C0C',
        surface: '#111111',
        elevated: '#191919',
        accent: {
          primary: '#F5E900',
          hover: '#D9D000',
          // Informational state (running, in progress, analyst). Deliberately cool so it never reads as risk.
          secondary: '#9DB8D6',
          ink: '#0A0A0A',
        },
        ink: {
          primary: '#F5F5F0',
          secondary: '#A3A3A3',
          muted: '#707070',
        },
        border: {
          subtle: '#292929',
          strong: '#3A3A3A',
        },
        severity: {
          critical: '#FF4545',
          high: '#FF8A35',
          medium: '#EACD42',
          low: '#78C98A',
        },
        molten: {
          yellow: '#F5E900',
          black: '#0D0D0D',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['"Inter Tight"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      borderRadius: {
        // Editorial, near-square geometry across the whole console.
        DEFAULT: '2px',
        md: '3px',
        lg: '4px',
        xl: '6px',
      },
      letterSpacing: {
        tightest: '-0.065em',
        kicker: '0.16em',
      },
      keyframes: {
        'radar-sweep': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'ping-soft': {
          '0%': { transform: 'scale(1)', opacity: '0.7' },
          '100%': { transform: 'scale(2.4)', opacity: '0' },
        },
      },
      animation: {
        'radar-sweep': 'radar-sweep 4s linear infinite',
        'rise-in': 'rise-in 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both',
        'ping-soft': 'ping-soft 2.4s cubic-bezier(0, 0, 0.2, 1) infinite',
      },
    },
  },
  plugins: [],
};
