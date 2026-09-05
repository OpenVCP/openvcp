/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        // Exact hex values from branding.md (OBWS style guide). Do not
        // approximate — every color here must trace to that document.
        ovcp: {
          primary: '#4aaed9',
          'primary-hover': '#7bc8f0',
          'primary-active': '#3d9bc4',
          text: '#eaedf0',
          'text-secondary': '#acbac3',
          'text-tertiary': '#495865',
          bg: '#1b2a32',
          card: '#17242b',
          hover: '#28404d',
          border: '#21333b',
          'bg-deep-1': '#0f1922',
          'bg-deep-2': '#0a1219',
          header: '#00364d',
          success: '#4cd400',
          'success-bg': '#1a3a00',
          'success-border': '#1d5100',
          error: '#EA400D',
          'error-bg': '#3d1214',
          'error-border': '#c21d00',
          warning: '#e8b339',
          'warning-bg': '#3d2e00',
          info: '#4aaed9',
          'info-bg': '#00355c',
        },
        // Alias used by legacy inline styles — same hex values as `ovcp.*`.
        harbor: {
          bg: '#1b2a32',
          sidebar: '#1b2a32',
          card: '#17242b',
          border: '#21333b',
          accent: '#4aaed9',
          'accent-hover': '#7bc8f0',
          text: '#eaedf0',
          header: '#00364d',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      fontSize: {
        'page-title': ['24px', { lineHeight: '32px' }],
        'section-title': ['18px', { lineHeight: '24px' }],
        'subsection': ['16px', { lineHeight: '22px' }],
        'body': ['14px', { lineHeight: '20px' }],
        'secondary': ['13px', { lineHeight: '18px' }],
        'caption': ['12px', { lineHeight: '16px' }],
        'technical': ['13px', { lineHeight: '18px' }],
      },
      borderRadius: {
        'sm': '2px',
        'DEFAULT': '4px',
        'md': '6px',
      },
      boxShadow: {
        'DEFAULT': '0 1px 3px rgba(0,0,0,0.08)',
      },
      spacing: {
        '0': '0',
        '1': '4px',
        '2': '8px',
        '3': '12px',
        '4': '16px',
        '5': '20px',
        '6': '24px',
        '8': '32px',
        '10': '40px',
        '12': '48px',
        '16': '64px',
      }
    }
  },
  plugins: [],
  darkMode: 'class'
}