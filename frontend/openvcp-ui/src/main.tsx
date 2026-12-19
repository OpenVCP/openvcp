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

// Read resolved colors so Ant Design can calculate its derived tokens.
const mineralIris = getComputedStyle(document.documentElement)
const color = (name: string) => mineralIris.getPropertyValue(`--ovcp-${name}`).trim()

const openvcpTheme = {
  algorithm: theme.darkAlgorithm,
  token: {
    colorPrimary: color('primary'),
    colorPrimaryHover: color('primary-hover'),
    colorPrimaryActive: color('primary-active'),
    colorTextLightSolid: color('bg'),
    colorLink: color('primary'),
    colorLinkHover: color('primary-hover'),
    colorLinkActive: color('primary-hover'),
    colorSuccess: color('success'),
    colorSuccessBg: color('success-bg'),
    colorSuccessBorder: color('success'),
    colorWarning: color('warning'),
    colorWarningBg: color('warning-bg'),
    colorWarningBorder: color('warning'),
    colorError: color('error'),
    colorErrorBg: color('error-bg'),
    colorErrorBorder: color('error'),
    colorInfo: color('primary'),
    colorInfoBg: color('info-bg'),
    colorInfoBorder: color('primary'),
    colorBgBase: color('bg'),
    colorBgContainer: color('card'),
    colorBgElevated: color('card'),
    colorBgLayout: color('bg'),
    colorBgSpotlight: color('hover'),
    colorText: color('text'),
    colorTextSecondary: color('text-secondary'),
    colorTextTertiary: color('text-secondary'),
    colorBorder: color('border'),
    colorBorderSecondary: color('border'),
    borderRadius: 3,
    borderRadiusSM: 3,
    borderRadiusLG: 6,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
    fontSize: 14,
  },
  components: {
    Layout: {
      bodyBg: color('bg'),
      headerBg: color('card'),
      siderBg: color('bg'),
    },
    Menu: {
      darkItemBg: color('bg'),
      darkItemSelectedBg: color('hover'),
      darkItemHoverBg: color('hover'),
      darkItemColor: color('text-secondary'),
      darkItemSelectedColor: color('text'),
    },
    Card: {
      colorBgContainer: color('card'),
      colorBorderSecondary: color('border'),
      paddingLG: 16,
    },
    Input: {
      colorBgContainer: color('bg'),
      colorBorder: color('border'),
      activeBorderColor: color('primary'),
      hoverBorderColor: color('primary'),
      activeShadow: '0 0 0 2px var(--ovcp-focus-glow)',
    },
    Button: {
      primaryColor: color('bg'),
      dangerColor: color('bg'),
      controlHeight: 28,
      colorPrimaryHover: color('primary-hover'),
      colorPrimaryActive: color('primary-active'),
      defaultBorderColor: color('border'),
      defaultColor: color('text-secondary'),
      defaultHoverBg: color('hover'),
    },
    Table: {
      colorBgContainer: color('card'),
      headerBg: color('bg'),
      headerColor: color('text-secondary'),
      rowHoverBg: color('hover'),
      borderColor: color('border'),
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