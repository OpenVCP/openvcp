/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        ovcp: {
          primary: 'var(--ovcp-primary)',
          'primary-hover': 'var(--ovcp-primary-hover)',
          'primary-active': 'var(--ovcp-primary-active)',
          text: 'var(--ovcp-text)',
          'text-secondary': 'var(--ovcp-text-secondary)',
          'text-tertiary': 'var(--ovcp-text-secondary)',
          bg: 'var(--ovcp-bg)',
          card: 'var(--ovcp-card)',
          hover: 'var(--ovcp-hover)',
          border: 'var(--ovcp-border)',
          'bg-deep-1': 'var(--ovcp-bg)',
          'bg-deep-2': 'var(--ovcp-bg)',
          header: 'var(--ovcp-card)',
          success: 'var(--ovcp-success)',
          'success-bg': 'var(--ovcp-success-bg)',
          'success-border': 'var(--ovcp-success)',
          error: 'var(--ovcp-error)',
          'error-bg': 'var(--ovcp-error-bg)',
          'error-border': 'var(--ovcp-error)',
          warning: 'var(--ovcp-warning)',
          'warning-bg': 'var(--ovcp-warning-bg)',
          info: 'var(--ovcp-primary)',
          'info-bg': 'var(--ovcp-info-bg)',
        },
        // Alias used by legacy inline styles — same hex values as `ovcp.*`.
        harbor: {
          bg: 'var(--ovcp-bg)',
          sidebar: 'var(--ovcp-bg)',
          card: 'var(--ovcp-card)',
          border: 'var(--ovcp-border)',
          accent: 'var(--ovcp-primary)',
          'accent-hover': 'var(--ovcp-primary-hover)',
          text: 'var(--ovcp-text)',
          header: 'var(--ovcp-card)',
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