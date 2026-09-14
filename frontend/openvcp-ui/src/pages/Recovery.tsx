import { Card, Row, Col, Tag, Button, Space, Table, Progress, Alert } from 'antd'
import { ReloadOutlined, SafetyOutlined, DatabaseOutlined, ClockCircleOutlined, WarningOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../components/PageHeader'
import { api } from '../services/api'
import { formatBytes, formatDate } from '../services/backup'
import { EmptyState } from '../components/EmptyState'

interface DrOverview {
  recoveryPoints: number
  totalBytes: number
  protectedInstances: number
  policiesActive: number
  lastRecoveryPoint?: string
}

interface RecoveryPoint {
  id: string
  instanceName: string
  project: string
  archiveSize: number
  status: string
  snapshotName?: string
  completedAt?: string
  policyName?: string
}

export function Recovery() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['ops-recovery-points'] })
    queryClient.invalidateQueries({ queryKey: ['ops-dr-overview'] })
  }

  const { data: dr } = useQuery<DrOverview>({
    queryKey: ['ops-dr-overview'],
    queryFn: () => api.get('/backup/dr/overview').then((r) => r.data),
    refetchInterval: 30000,
  })

  const { data: points, isLoading } = useQuery<RecoveryPoint[]>({
    queryKey: ['ops-recovery-points'],
    queryFn: () => api.get('/backup/recovery-points', { params: { status: 'completed' } }).then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const lastRpo = dr?.lastRecoveryPoint ? formatDate(dr.lastRecoveryPoint) : 'never'
  const ready = (points ?? []).length
  const readiness = dr?.protectedInstances ? Math.min(100, Math.round((ready / dr.protectedInstances) * 100)) : 0

  return (
    <div>
      <PageHeader
        title="Recovery"
        subtitle="Disaster recovery readiness — protected data and last recovery objective"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
            <Button type="primary" size="small" ghost onClick={() => navigate('/protection/disaster-recovery')}>Open DR Center</Button>
          </Space>
        }
      />

      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12} lg={6}>
          <Card size="small">
            <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Readiness</div>
            <div style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 70, flexShrink: 0 }}>
                <Progress type="circle" percent={readiness} size={70} strokeColor={readiness >= 100 ? 'var(--ovcp-success)' : 'var(--ovcp-info)'} trailColor="var(--ovcp-border)" />
              </div>
              <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
                {ready} of {dr?.protectedInstances ?? 0} protected instances have a completed recovery point
              </div>
            </div>
          </Card>
        </Col>
        <StatCard title="Recovery Points" value={dr?.recoveryPoints ?? '—'} sub="total archives" icon={<DatabaseOutlined />} color="var(--ovcp-info)" />
        <StatCard title="Last RPO" value={lastRpo} sub="Recovery Point Objective" icon={<ClockCircleOutlined />} color="var(--ovcp-warning)" />
        <StatCard title="Protected Data" value={formatBytes(dr?.totalBytes)} sub="archive bytes stored" icon={<SafetyOutlined />} color="var(--ovcp-success)" />
      </Row>

      {dr && dr.policiesActive === 0 && ready === 0 && (
        <Alert
          type="info"
          showIcon
          style={{ marginTop: 12 }}
          message="No recovery data yet"
          description="Recovery readiness is driven by backup policies. Enable a policy (Protection → Policies) and run it to generate recovery points."
        />
      )}
      {dr && dr.policiesActive === 0 && ready > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          icon={<WarningOutlined />}
          message="All policies are disabled"
          description={`There are ${ready} stored recovery points, but no backup policy is enabled. Enable a policy to keep recovery points fresh and within RPO.`}
        />
      )}

      <Card size="small" title="Latest Recovery Points" style={{ marginTop: 12 }}>
        <Table
          dataSource={(points ?? []).slice(0, 15)}
          loading={isLoading}
          rowKey="id"
          size="small"
          pagination={false}
          locale={{ emptyText: <EmptyState title="No recovery points" description="No completed recovery points exist yet." /> }}
          columns={[
            { title: 'Instance', dataIndex: 'instanceName', key: 'instanceName', render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: 'Policy', dataIndex: 'policyName', key: 'policyName', render: (v?: string) => v || '—' },
            { title: 'Snapshot', dataIndex: 'snapshotName', key: 'snapshotName', render: (v?: string) => <span className="mono" style={{ fontSize: 12 }}>{v || '—'}</span> },
            { title: 'Size', dataIndex: 'archiveSize', key: 'size', render: (v: number) => formatBytes(v) },
            { title: 'Completed', dataIndex: 'completedAt', key: 'completedAt', render: (v?: string) => formatDate(v) },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              render: (s: string) => <Tag color={s === 'completed' ? 'success' : s === 'failed' ? 'error' : 'processing'}>{s}</Tag>,
            },
          ]}
        />
      </Card>
    </div>
  )
}

function StatCard({ title, value, sub, icon, color }: { title: string; value: React.ReactNode; sub: string; icon: React.ReactNode; color: string }) {
  return (
    <Col xs={24} sm={12} lg={6}>
      <Card size="small">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4 }}>{title}</div>
          <span style={{ fontSize: 18, color }}>{icon}</span>
        </div>
        <div style={{ marginTop: 4, fontSize: 22, fontWeight: 700, color: 'var(--ovcp-text)', wordBreak: 'break-word', lineHeight: 1.2 }}>{value}</div>
        <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', marginTop: 4 }}>{sub}</div>
      </Card>
    </Col>
  )
}