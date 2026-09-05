import { Card, Row, Col, Statistic } from 'antd'
import { CloudServerOutlined } from '@ant-design/icons'
import { PageHeader } from '../components/PageHeader'

export function About() {
  return (
    <div>
      <PageHeader title="About" subtitle="About OpenVCP" />
      <Card style={{ maxWidth: 720 }}>
        <div style={{ textAlign: 'center', padding: '16px 0' }}>
          <CloudServerOutlined style={{ fontSize: 48, color: 'var(--ovcp-primary)' }} />
          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--ovcp-text)', marginTop: 12, letterSpacing: '0.3px' }}>
            OpenVCP
          </div>
        </div>
        <p style={{ color: 'var(--ovcp-text-secondary)', textAlign: 'center', maxWidth: 480, margin: '16px auto' }}>
          OpenVCP is an open-source infrastructure and virtualization platform built on Linux and Incus.
          It provides compute, storage, networking and orchestration for virtual machines and Linux containers.
        </p>
        <Row gutter={16} style={{ textAlign: 'center', marginTop: 24 }}>
          <Col span={8}>
            <Statistic title="Version" value="1.0.0" valueStyle={{ color: 'var(--ovcp-primary)' }} />
          </Col>
          <Col span={8}>
            <Statistic title="License" value="Open Source" valueStyle={{ color: 'var(--ovcp-primary)' }} />
          </Col>
          <Col span={8}>
            <Statistic title="Runtime" value="Incus" valueStyle={{ color: 'var(--ovcp-primary)' }} />
          </Col>
        </Row>
      </Card>
    </div>
  )
}
