import { useMemo } from 'react'
import { Row, Col, Card, Tag } from 'antd'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { StatPanel } from '../../components/StatPanel'
import { GaugePanel } from '../../components/GaugePanel'
import { usePolicies, useRecoveryPoints, useOverview } from '../../services/backup'

const statusColors: Record<string, string> = {
  online: 'success',
  offline: 'error',
  degraded: 'warning',
  unknown: 'default',
  active: 'success',
  disabled: 'default',
  error: 'error',
  QUEUED: 'processing',
  RUNNING: 'processing',
  SUCCESS: 'success',
  FAILED: 'error',
  CANCELLED: 'default',
  WARNING: 'warning',
  VERIFYING: 'processing',
}

export function ProtectionOverview() {
  const policies = usePolicies()
  const recoveryPoints = useRecoveryPoints()
  const { data: overview } = useOverview()

  const totalRepos = policies.data?.length ?? 0
  const activePolicies = policies.data?.filter((p: any) => p.enabled).length ?? 0
  const runningRuns = (recoveryPoints.data ?? []).filter((r: any) => r.status === 'running').length
  const failedRuns = (recoveryPoints.data ?? []).filter((r: any) => r.status === 'failed').length

  const totalBytes = useMemo(() =>
    (overview?.totalBytes ?? 0),
  [overview?.totalBytes])
  const lastRecoveryPoint = useMemo(() =>
    overview?.lastRecoveryPoint ? overview.lastRecoveryPoint.toString() : null,
  [overview?.lastRecoveryPoint])

  return (
    <div>
      <PageHeader title="Protection Overview" subtitle="Backup & Disaster Recovery platform status" />

      {/* Top stat row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <StatPanel title="Policies" value={totalRepos} color="var(--ovcp-primary)" sub={`${activePolicies} active`} />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Recovery Points" value={runningRuns + failedRuns} color="var(--ovcp-info)" sub={`${runningRuns} running, ${failedRuns} failed`} />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Store Status" value="online" color="var(--ovcp-success)" sub="local backup store" />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Last RPO" value={lastRecoveryPoint ?? 'never'} color="var(--ovcp-warning)" sub="Recovery Point Objective" />
        </Col>
      </Row>

      {/* Storage row */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={12} md={4}>
          <StatPanel title="Total Capacity" value="—" color="var(--ovcp-primary)" sub="configured in policies" />
        </Col>
        <Col xs={12} md={4}>
          <StatPanel title="Used" value="—" color="var(--ovcp-warning)" sub="by recovery points" />
        </Col>
        <Col xs={12} md={4}>
          <StatPanel title="Free" value="—" color="var(--ovcp-success)" sub="available store" />
        </Col>
      </Row>

      {/* Recent runs table */}
      <Card title="Recent Recovery Points" style={{ marginTop: 16 }}>
        <p style={{ textAlign: 'center', padding: 24, color: '#888' }}>
          <p>Gerencie recovery points via a página "Recovery Points" ou use a API directly.</p>
        </p>
      </Card>
    </div>
  )
}