import { useMemo } from 'react'
import { Row, Col, Card, Progress, Tag, Table, Alert } from 'antd'
import {
  SafetyCertificateOutlined,
  DatabaseOutlined,
  ClockCircleOutlined,
  CheckCircleOutlined,
  FileProtectOutlined,
} from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../services/api'
import { formatBytes, formatDate } from '../../services/backup'
import { EmptyState } from '../../components/EmptyState'

interface BackupOverview {
  policies: number
  policiesActive: number
  recoveryPoints: number
  running: number
  totalBytes: number
  lastRecoveryPoint?: string | null
  store?: {
    path: string
    status: string
    capacity: number
    freeSpace: number
    backupBytes: number
    archives: number
  }
}

interface DrOverview {
  recoveryPoints: number
  totalBytes: number
  protectedInstances: number
  policiesActive: number
  lastRecoveryPoint?: string | null
}

interface RecentPoint {
  id: string
  instanceName: string
  project: string
  archiveSize: number
  status: string
  snapshotName?: string
  createdAt?: string
  completedAt?: string
  policyName?: string
}

export function ProtectionOverview() {
  const navigate = useNavigate()

  const { data: overview, isLoading } = useQuery<BackupOverview>({
    queryKey: ['backup-overview'],
    queryFn: () => api.get('/backup/overview').then((r) => r.data),
    refetchInterval: 30000,
  })

  const { data: dr } = useQuery<DrOverview>({
    queryKey: ['backup-dr-overview'],
    queryFn: () => api.get('/backup/dr/overview').then((r) => r.data),
    refetchInterval: 60000,
  })

  const { data: recent } = useQuery<RecentPoint[]>({
    queryKey: ['backup-recent-points'],
    queryFn: () => api.get('/backup/recovery-points').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const store = overview?.store
  const lastRpo = useMemo(() => (overview?.lastRecoveryPoint ? formatDate(overview.lastRecoveryPoint) : 'never'), [overview?.lastRecoveryPoint])
  const lastDrRpo = useMemo(() => (dr?.lastRecoveryPoint ? formatDate(dr.lastRecoveryPoint) : 'never'), [dr?.lastRecoveryPoint])

  const usedBytes = store ? store.capacity - store.freeSpace : 0
  const usedPct = store && store.capacity > 0 ? Math.min(100, Math.round((usedBytes / store.capacity) * 100)) : 0

  const failedRuns = (recent ?? []).filter((r) => r.status === 'failed').length
  const runningRuns = (recent ?? []).filter((r) => r.status === 'running').length

  const stats = [
    {
      title: 'Policies',
      value: overview?.policies ?? '—',
      sub: `${overview?.policiesActive ?? 0} active`,
      color: 'var(--ovcp-primary)',
      icon: <SafetyCertificateOutlined />,
      path: '/protection/policies',
    },
    {
      title: 'Recovery Points',
      value: overview?.recoveryPoints ?? '—',
      sub: overview?.running ? `${overview.running} running` : `total protected in store`,
      color: 'var(--ovcp-info)',
      icon: <DatabaseOutlined />,
      path: '/protection/recovery-points',
    },
    {
      title: 'Protected Instances',
      value: dr?.protectedInstances ?? '—',
      sub: `${dr?.policiesActive ?? 0} policies active`,
      color: 'var(--ovcp-success)',
      icon: <FileProtectOutlined />,
      path: '/protection/repositories',
    },
    {
      title: 'Last RPO',
      value: lastRpo,
      sub: 'Recovery Point Objective',
      color: 'var(--ovcp-warning)',
      icon: <ClockCircleOutlined />,
      tiny: true,
    },
  ]

  return (
    <div>
      <PageHeader title="Protection Overview" subtitle="Backup & Disaster Recovery platform status" />

      <Row gutter={[12, 12]}>
        {stats.map((s: any) => (
          <Col xs={24} sm={12} lg={6} key={s.title}>
            <Card
              size="small"
              hoverable={!!s.path}
              onClick={s.path ? () => navigate(s.path) : undefined}
              style={{ cursor: s.path ? 'pointer' : 'default' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4 }}>
                  {s.title}
                </div>
                <span style={{ fontSize: 18, color: s.color }}>{s.icon}</span>
              </div>
              <div style={{ marginTop: 4 }}>
                <span style={{
                  fontSize: s.tiny ? 18 : 28,
                  fontWeight: 700,
                  color: 'var(--ovcp-text)',
                  lineHeight: 1.2,
                  wordBreak: 'break-word',
                }}>
                  {s.value}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', marginTop: 4 }}>{s.sub}</div>
            </Card>
          </Col>
        ))}
      </Row>

      <Row gutter={[12, 12]} style={{ marginTop: 12 }}>
        <Col xs={24} lg={14}>
          <Card size="small" title="Storage" extra={<Tag color={store?.status === 'online' ? 'success' : 'error'}>{store?.status ?? 'unknown'}</Tag>}>
            {store ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 90 }}>
                  <Progress
                    type="circle"
                    percent={usedPct}
                    size={90}
                    strokeColor="var(--ovcp-info)"
                    trailColor="var(--ovcp-border)"
                    format={(p) => `${p}%`}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <span style={{ color: 'var(--ovcp-text-secondary)', fontSize: 12 }}>Store path</span>
                    <span style={{ fontSize: 12 }}>{store.path}</span>
                  </div>
                  <Row gutter={8}>
                    <Col span={6}>
                      <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>Capacity</div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{formatBytes(store.capacity)}</div>
                    </Col>
                    <Col span={6}>
                      <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>Used</div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{formatBytes(usedBytes)}</div>
                    </Col>
                    <Col span={6}>
                      <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>Free</div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{formatBytes(store.freeSpace)}</div>
                    </Col>
                    <Col span={6}>
                      <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>Backups</div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{formatBytes(store.backupBytes)} · {store.archives}</div>
                    </Col>
                  </Row>
                </div>
              </div>
            ) : (
              <div style={{ padding: '12px 0', color: 'var(--ovcp-text-tertiary)' }}>{isLoading ? 'Loading…' : 'Storage info unavailable'}</div>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card size="small" title="Disaster Recovery" extra={<Tag color="purple">DR</Tag>}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--ovcp-border)' }}>
              <span style={{ color: 'var(--ovcp-text-secondary)' }}>Recovery points</span>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{dr?.recoveryPoints ?? '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--ovcp-border)' }}>
              <span style={{ color: 'var(--ovcp-text-secondary)' }}>Data protected</span>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{dr ? formatBytes(dr.totalBytes) : '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--ovcp-border)' }}>
              <span style={{ color: 'var(--ovcp-text-secondary)' }}>Last RPO</span>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{lastDrRpo}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span style={{ color: 'var(--ovcp-text-secondary)' }}>Status</span>
              <span>
                {runningRuns > 0 ? <Tag color="processing">restore/backup running ({runningRuns})</Tag> : <Tag color="success"><CheckCircleOutlined /> operational</Tag>}
                {failedRuns > 0 && <Tag color="error">{failedRuns} failed</Tag>}
              </span>
            </div>
          </Card>
        </Col>
      </Row>

      <Card size="small" title="Recent Recovery Points" style={{ marginTop: 12 }} extra={<a onClick={() => navigate('/protection/recovery-points')}>View all</a>}>
        <Table
          dataSource={(recent ?? []).slice(0, 8)}
          rowKey="id"
          size="small"
          pagination={false}
          loading={isLoading}
          locale={{
            emptyText: (
              <EmptyState
                title="No recovery points yet"
                description="Backups run automatically once a policy is enabled, or click Run on a policy to trigger one now."
              />
            ),
          }}
          columns={[
            {
              title: 'Instance',
              dataIndex: 'instanceName',
              key: 'instanceName',
              render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
            },
            { title: 'Policy', dataIndex: 'policyName', key: 'policyName', render: (v?: string) => v || '—' },
            { title: 'Snapshot', dataIndex: 'snapshotName', key: 'snapshotName', render: (v?: string) => <span className="mono">{v || '—'}</span> },
            { title: 'Size', dataIndex: 'archiveSize', key: 'archiveSize', render: (v: number) => formatBytes(v) },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              render: (s: string) => (
                <Tag color={s === 'completed' ? 'success' : s === 'failed' ? 'error' : 'processing'}>{s}</Tag>
              ),
            },
            { title: 'Completed', dataIndex: 'completedAt', key: 'completedAt', render: (v?: string) => formatDate(v) },
          ]}
        />
      </Card>

      {overview && !overview.store && (
        <Alert
          type="warning"
          showIcon
          style={{ marginTop: 12 }}
          message="Storage metrics unavailable"
          description="The local backup store could not be probed. Capacity figures will appear once the store responds."
        />
      )}
    </div>
  )
}