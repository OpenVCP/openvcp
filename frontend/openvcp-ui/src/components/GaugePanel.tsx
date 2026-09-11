import { Card } from 'antd'

interface GaugePanelProps {
  title: string
  value: number
  max: number
  unit?: string
  color?: string
  decimals?: number
  subtitle?: string
}

/**
 * Circular gauge card — Grafana-style gauge panel using CSS conic-gradient.
 * The filled arc corresponds to value/max and the color shifts at thresholds.
 */
export function GaugePanel({ title, value, max, unit = '', color, decimals = 1, subtitle }: GaugePanelProps) {
  const pct = max > 0 ? Math.min(value / max, 1) : 0
  const displayValue = Number.isFinite(value) ? value.toFixed(decimals) : '—'
  const radius = 52
  const circumference = 2 * Math.PI * radius // ~326.7
  const filled = pct * circumference
  const remaining = circumference - filled

  let fillColor = color ?? 'var(--ovcp-primary)'
  if (!color) {
    if (pct > 0.85) fillColor = 'var(--ovcp-error)'
    else if (pct > 0.65) fillColor = 'var(--ovcp-warning)'
    else fillColor = 'var(--ovcp-success)'
  }

  return (
    <Card bodyStyle={{ padding: 16, textAlign: 'center' }} style={{ height: '100%' }}>
      <div style={{ position: 'relative', width: 120, height: 120, margin: '0 auto 8px' }}>
        <svg viewBox="0 0 120 120" width={120} height={120}>
          <circle
            cx="60" cy="60" r="52"
            fill="none"
            stroke="var(--ovcp-border)"
            strokeWidth="10"
          />
          <circle
            cx="60" cy="60" r="52"
            fill="none"
            stroke={fillColor}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${filled} ${remaining}`}
            strokeDashoffset={circumference / 4}
            style={{ transition: 'stroke-dasharray 0.6s ease, stroke 0.3s ease' }}
          />
        </svg>
        <div style={{
          position: 'absolute',
          top: 0, left: 0, width: '100%', height: '100%',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 22, fontWeight: 700, color: fillColor, lineHeight: 1 }}>{displayValue}</span>
          {unit && <span style={{ fontSize: 11, color: 'var(--ovcp-text-secondary)' }}>{unit}</span>}
        </div>
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ovcp-text)' }}>{title}</div>
      {subtitle && <div style={{ fontSize: 11, color: 'var(--ovcp-text-secondary)', marginTop: 2 }}>{subtitle}</div>}
    </Card>
  )
}
