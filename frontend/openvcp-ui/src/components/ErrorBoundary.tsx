import { Component, ErrorInfo, ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * Catches render-time exceptions so the user sees a real error message
 * instead of a blank/frozen screen. Per anti-mock policy: show the real
 * error, never hide it.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('OpenVCP UI crashed:', error, info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--ovcp-bg)',
          color: 'var(--ovcp-text)',
          fontFamily: 'Inter, sans-serif',
          padding: 24,
          textAlign: 'center',
        }}>
          <h2 style={{ color: 'var(--ovcp-error)' }}>Something went wrong</h2>
          <pre style={{
            background: 'var(--ovcp-card)',
            border: '1px solid var(--ovcp-border)',
            borderRadius: 3,
            padding: 16,
            maxWidth: 700,
            overflow: 'auto',
            color: 'var(--ovcp-text-secondary)',
            fontSize: 13,
          }}>
            {this.state.error.message}
          </pre>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: 16,
              background: 'var(--ovcp-primary)',
              color: 'var(--ovcp-bg)',
              border: 'none',
              borderRadius: 3,
              padding: '8px 20px',
              cursor: 'pointer',
            }}
          >
            Reload
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
