import { Card } from 'antd'

interface StatPanelProps {
  title: string
  value: string | number
  unit?: string
  color?: string
  icon?: React.ReactNode
  sub?: string
}

/**
 * Grafana-style stat panel: big number, small unit, optional icon and footer.
 */
export function StatPanel({ title, value, unit, color, icon, sub }: StatPanelProps) {
  return (
    <Card bodyStyle={{ padding: 16 }} style={{ height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4 }}>
          {title}
        </div>
        {icon && <span style={{ fontSize: 20, color: color ?? 'var(--ovcp-text-secondary)' }}>{icon}</span>}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', marginTop: 4 }}>
        <span style={{
          fontSize: 32,
          fontWeight: 700,
          fontVariantNumeric: 'tabular-nums',
          color: color ?? 'var(--ovcp-text)',
          lineHeight: 1.1,
        }}>
          {value}
        </span>
        {unit && <span style={{ fontSize: 13, marginLeft: 6, color: 'var(--ovcp-text-secondary)' }}>{unit}</span>}
      </div>
      {sub && <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', marginTop: 4 }}>{sub}</div>}
    </Card>
  )
}