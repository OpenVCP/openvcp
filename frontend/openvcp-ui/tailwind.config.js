/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#F0FAFF',
          100: '#E1F5FE',
          200: '#B3E5FC',
          300: '#81D4FA',
          400: '#29B6F6',
          500: '#03A9F4',
          600: '#039BE5',
          700: '#0288D1',
          800: '#0277BD',
          900: '#01579B',
        },
        ovcp: {
          primary: '#0078D4',
          'primary-hover': '#0067B8',
          'primary-active': '#005A9E',
          success: '#2E7D32',
          'success-bg': '#E8F5E9',
          warning: '#ED6C02',
          'warning-bg': '#FFF4E5',
          error: '#D32F2F',
          'error-bg': '#FDECEC',
          info: '#0288D1',
          'info-bg': '#E1F5FE',
        },
        gray: {
          50: '#FAFAFA',
          100: '#F5F5F5',
          200: '#EEEEEE',
          300: '#E0E0E0',
          400: '#BDBDBD',
          500: '#9E9E9E',
          600: '#757575',
          700: '#616161',
          800: '#424242',
          900: '#212121',
        },
        sidebar: {
          bg: '#263238',
          text: '#ECEFF1',
          muted: '#90A4AE',
          active: '#37474F',
        },
        dark: {
          bg: '#121212',
          surface: '#1E1E1E',
          'surface-2': '#242424',
          text: '#FFFFFF',
          'text-secondary': '#B0BEC5',
          border: '#37474F',
        }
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