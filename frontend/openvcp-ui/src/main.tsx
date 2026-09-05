import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ConfigProvider, theme } from 'antd'
import { App } from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import './theme/index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

// OpenVCP dark theme — exact hex values from branding.md (OBWS style guide).
// Do not approximate these; they must match branding.md 1:1.
const openvcpTheme = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: '#4aaed9',
    colorLink: '#4aaed9',
    colorLinkHover: '#7bc8f0',
    colorLinkActive: '#3d9bc4',
    colorSuccess: '#4cd400',
    colorSuccessBg: '#1a3a00',
    colorSuccessBorder: '#1d5100',
    colorWarning: '#e8b339',
    colorWarningBg: '#3d2e00',
    colorWarningBorder: '#e8b339',
    colorError: '#EA400D',
    colorErrorBg: '#3d1214',
    colorErrorBorder: '#c21d00',
    colorInfo: '#4aaed9',
    colorInfoBg: '#00355c',
    colorInfoBorder: '#4aaed9',
    colorBgBase: '#1b2a32',
    colorBgContainer: '#17242b',
    colorBgElevated: '#17242b',
    colorBgLayout: '#1b2a32',
    colorBgSpotlight: '#28404d',
    colorText: '#eaedf0',
    colorTextSecondary: '#acbac3',
    colorTextTertiary: '#495865',
    colorBorder: '#21333b',
    colorBorderSecondary: '#21333b',
    borderRadius: 3,
    borderRadiusSM: 3,
    borderRadiusLG: 6,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    fontSize: 14,
  },
  components: {
    Layout: {
      bodyBg: '#1b2a32',
      headerBg: '#00364d',
      siderBg: '#1b2a32',
    },
    Menu: {
      darkItemBg: '#1b2a32',
      darkItemSelectedBg: '#28404d',
      darkItemHoverBg: '#28404d',
      darkItemColor: '#acbac3',
      darkItemSelectedColor: '#eaedf0',
    },
    Card: {
      colorBgContainer: '#17242b',
      colorBorderSecondary: '#21333b',
      paddingLG: 16,
    },
    Input: {
      colorBgContainer: '#1b2a32',
      colorBorder: '#21333b',
      activeBorderColor: '#4aaed9',
      hoverBorderColor: '#4aaed9',
      activeShadow: '0 0 0 2px rgba(74,174,217,.15)',
    },
    Button: {
      controlHeight: 28,
      colorPrimaryHover: '#7bc8f0',
      colorPrimaryActive: '#3d9bc4',
      defaultBorderColor: '#21333b',
      defaultColor: '#acbac3',
      defaultHoverBg: '#28404d',
    },
    Table: {
      colorBgContainer: '#17242b',
      headerBg: '#0f1922',
      headerColor: '#495865',
      rowHoverBg: '#1e303a',
      borderColor: '#21333b',
      cellPaddingBlock: 8,
      cellPaddingInline: 12,
    },
  },
} as const

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <ConfigProvider theme={openvcpTheme}>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </QueryClientProvider>
      </ConfigProvider>
    </ErrorBoundary>
  </React.StrictMode>
)