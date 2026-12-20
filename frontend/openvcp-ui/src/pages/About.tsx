import { Card } from 'antd'
import { CloudServerOutlined } from '@ant-design/icons'
import { PageHeader } from '../components/PageHeader'

export function About() {
  return (
    <div>
      <PageHeader title="About" subtitle="About Openvcp" />
      <Card style={{ maxWidth: 720 }}>
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <CloudServerOutlined style={{ fontSize: 48, color: 'var(--ovcp-primary)' }} />
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--ovcp-text)', marginTop: 12, letterSpacing: '0.3px' }}>
            Openvcp
          </div>
        </div>
        <p style={{ color: 'var(--ovcp-text-secondary)', textAlign: 'center', maxWidth: 480, margin: '16px auto' }}>
          Openvcp manages compute, storage, networking and protection for machines and containers.
        </p>
      </Card>
    </div>
  )
}
