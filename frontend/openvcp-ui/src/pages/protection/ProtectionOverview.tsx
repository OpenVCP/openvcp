import { useMemo } from 'react'
import { Row, Col, Card, Table, Tag } from 'antd'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { StatPanel } from '../../components/StatPanel'
import { GaugePanel } from '../../components/GaugePanel'
import {
  useRepositories,
  useBackupJobs,
  useBackupRuns,
  useRepositoryStats,
  useHealth,
} from '../../services/backup'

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
  const repos = useRepositories()
  const jobs = useBackupJobs()
  const runs = useBackupRuns({ pageSize: 10 })
  const stats = useRepositoryStats()
  const health = useHealth()

  const totalRepos = repos.data?.length ?? 0
  const onlineRepos = repos.data?.filter((r: any) => r.status === 'online').length ?? 0
  const totalJobs = jobs.data?.length ?? 0
  const activeJobs = jobs.data?.filter((j: any) => j.enabled && j.status === 'active').length ?? 0
  const runningRuns = runs.data?.filter((r: any) => r.status === 'RUNNING').length ?? 0
  const failedRuns = runs.data?.filter((r: any) => r.status === 'FAILED').length ?? 0

  const totalCapacity = useMemo(() =>
    (stats.data ?? []).reduce((sum: number, s: any) => sum + (Number(s.capacity) || 0), 0), [stats.data])
  const totalUsed = useMemo(() =>
    (stats.data ?? []).reduce((sum: number, s: any) => sum + (Number(s.used) || 0), 0), [stats.data])
  const totalFree = useMemo(() =>
    (stats.data ?? []).reduce((sum: number, s: any) => sum + (Number(s.free) || 0), 0), [stats.data])

  const repoHealth = health.data?.data?.repositories === 'healthy'
  const apiHealth = health.data?.data?.api === 'ok'

  return (
    <div>
      <PageHeader title="Protection Overview" subtitle="Backup & Disaster Recovery platform status" />

      {/* Top stat row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <StatPanel title="Repositories" value={totalRepos} color="var(--ovcp-primary)" sub={`${onlineRepos} online`} />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Backup Jobs" value={totalJobs} color="var(--ovcp-info)" sub={`${activeJobs} active`} />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Running" value={runningRuns} color="var(--ovcp-warning)" sub="in progress" />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Failed (24h)" value={failedRuns} color={failedRuns > 0 ? 'var(--ovcp-error)' : 'var(--ovcp-success)'} sub="last 24 hours" />
        </Col>
      </Row>

      {/* Storage row */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={12} md={4}>
          <StatPanel title="Total Capacity" value={formatBytes(totalCapacity)} color="var(--ovcp-primary)" sub="across repositories" />
        </Col>
        <Col xs={12} md={4}>
          <StatPanel title="Used" value={formatBytes(totalUsed)} color="var(--ovcp-warning)" sub={`${totalCapacity > 0 ? ((totalUsed / totalCapacity) * 100).toFixed(1) : 0}%`} />
        </Col>
        <Col xs={12} md={4}>
          <StatPanel title="Free" value={formatBytes(totalFree)} color="var(--ovcp-success)" sub="available" />
        </Col>
      </Row>

      {/* Health row */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={12} md={6}>
          <GaugePanel title="Repository Health" value={repoHealth ? 100 : 0} max={100} unit="%" color={repoHealth ? 'var(--ovcp-success)' : 'var(--ovcp-error)'} subtitle={repoHealth ? 'All online' : 'Issues detected'} />
        </Col>
        <Col xs={12} md={6}>
          <GaugePanel title="API Health" value={apiHealth ? 100 : 0} max={100} unit="%" color={apiHealth ? 'var(--ovcp-success)' : 'var(--ovcp-error)'} subtitle={apiHealth ? 'Operational' : 'Degraded'} />
        </Col>
      </Row>

      {/* Recent runs table */}
      <Card title="Recent Backup Runs" style={{ marginTop: 16 }}>
        <Table
          dataSource={runs.data ?? []}
          loading={runs.isLoading}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          size="small"
          locale={{ emptyText: <EmptyState title="No runs" description="No backup runs recorded yet." /> }}
          columns={[
            { title: 'Job', dataIndex: 'jobId', key: 'jobId', width: 150 },
            { title: 'Instance', dataIndex: 'instanceId', key: 'instanceId', width: 150 },
            { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
            { title: 'Started', dataIndex: 'startedAt', key: 'startedAt', width: 180, render: (v: string) => v ? new Date(v).toLocaleString() : '—' },
            { title: 'Finished', dataIndex: 'finishedAt', key: 'finishedAt', width: 180, render: (v: string) => v ? new Date(v).toLocaleString() : '—' },
            { title: 'Duration', dataIndex: 'duration', key: 'duration', width: 100, render: (v: number) => v ? `${(v / 1000).toFixed(1)}s` : '—' },
            { title: 'Size', dataIndex: 'bytesWritten', key: 'bytesWritten', width: 120, render: (v: number) => v ? formatBytes(v) : '—' },
          ]}
        />
      </Card>
    </div>
  )
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}