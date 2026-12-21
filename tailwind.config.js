/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#090b10',
        charcoal: {
          950: '#0b0e14',
          900: '#0f1219',
          850: '#131720',
          800: '#161b26',
          750: '#1b2130',
          700: '#22293b',
          600: '#2e374d',
          500: '#424d69',
        },
        accent: {
          blue: '#4f7cff',
          indigo: '#6366f1',
          purple: '#8b5cf6',
          violet: '#a78bfa',
        },
        tally: {
          live: '#ef4444',
          ready: '#10b981',
          blank: '#f59e0b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'Cambria', '"Times New Roman"', 'Times', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        broadcast: '0 8px 30px rgba(0, 0, 0, 0.45)',
        'tally-live': '0 0 0 2px #ef4444, 0 0 24px rgba(239, 68, 68, 0.25)',
        'tally-blank': '0 0 0 2px #f59e0b, 0 0 24px rgba(245, 158, 11, 0.2)',
        'tally-idle': '0 0 0 1px #2e374d',
      },
    },
  },
  plugins: [],
};
