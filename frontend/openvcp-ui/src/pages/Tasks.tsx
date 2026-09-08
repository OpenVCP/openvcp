import { Card, Table, Tag, Tabs, Row, Col, Statistic } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Task {
  id: string
  type: string
  status: string
  progress: number
  targetName: string
  targetType: string
  createdAt: string
}

interface LogEntry {
  id: string
  timestamp: string
  level: string
  source: string
  message: string
}

interface AuditEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  resource: string
  outcome: string
}

const taskStatusColors: Record<string, string> = {
  pending: 'default',
  running: 'processing',
  success: 'success',
  failed: 'error',
  cancelled: 'default',
  retrying: 'warning',
}

const levelColors: Record<string, string> = {
  DEBUG: 'default',
  INFO: 'info',
  WARN: 'warning',
  ERROR: 'error',
  TRACE: 'default',
}

const outcomeColors: Record<string, string> = {
  success: 'success',
  failure: 'error',
  denied: 'warning',
}

const taskColumns: ColumnType<Task>[] = [
  { title: 'ID', dataIndex: 'id', key: 'id', width: 200 },
  { title: 'Type', dataIndex: 'type', key: 'type', width: 180 },
  { title: 'Target', dataIndex: 'targetName', key: 'targetName', width: 180 },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (status: string) => <Tag color={taskStatusColors[status] || 'default'}>{status}</Tag> },
  { title: 'Progress', dataIndex: 'progress', key: 'progress', width: 150, render: (progress: number) => <span>{progress}%</span> },
  { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', width: 180, sorter: true },
]

const logColumns: ColumnType<LogEntry>[] = [
  { title: 'Timestamp', dataIndex: 'timestamp', key: 'timestamp', width: 200, sorter: true },
  { title: 'Level', dataIndex: 'level', key: 'level', width: 100, render: (level: string) => <Tag color={levelColors[level] || 'default'}>{level}</Tag> },
  { title: 'Source', dataIndex: 'source', key: 'source', width: 180 },
  {
    title: 'Message',
    dataIndex: 'message',
    key: 'message',
    render: (message: string) => (
      <span style={{ maxWidth: 420, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }} title={message}>
        {message}
      </span>
    ),
  },
]

const auditColumns: ColumnType<AuditEntry>[] = [
  { title: 'Timestamp', dataIndex: 'timestamp', key: 'timestamp', width: 200, sorter: true },
  { title: 'Actor', dataIndex: 'actor', key: 'actor', width: 150 },
  { title: 'Action', dataIndex: 'action', key: 'action', width: 200 },
  { title: 'Resource', dataIndex: 'resource', key: 'resource', width: 180 },
  { title: 'Outcome', dataIndex: 'outcome', key: 'outcome', width: 120, render: (outcome: string) => <Tag color={outcomeColors[outcome] || 'default'}>{outcome}</Tag> },
]

function TasksTable<T>({ endpoint, queryKey, columns, refetchInterval, emptyTitle, emptyDescription, pageSize = 20 }: { endpoint: string; queryKey: string; columns: ColumnType<T>[]; refetchInterval?: number; emptyTitle?: string; emptyDescription?: string; pageSize?: number }) {
  const { data, isLoading, error } = useQuery<T[]>({
    queryKey: [queryKey],
    queryFn: async () => {
      const response = await api.get(endpoint)
      const payload = response.data?.data ?? response.data
      return Array.isArray(payload) ? (payload as T[]) : []
    },
    refetchInterval,
  })

  return (
    <Card>
      <Table
        columns={columns}
        dataSource={data ?? []}
        loading={isLoading}
        rowKey="id"
        pagination={{ pageSize }}
        locale={{
          emptyText: error ? (
            <EmptyState
              title="Not available"
              description={`The ${endpoint} endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.`}
            />
          ) : (
            <EmptyState title={emptyTitle ?? 'No data'} description={emptyDescription} />
          ),
        }}
      />
    </Card>
  )
}

function StatisticsTab() {
  const { data } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/dashboard/stats')
      return response.data
    },
    retry: false,
  })

  const { data: metrics } = useQuery<any>({
    queryKey: ['host-metrics'],
    queryFn: async () => {
      const response = await api.get('/metrics/latest')
      return response.data?.data
    },
    refetchInterval: 10000,
  })

  const { data: series } = useQuery<any[]>({
    queryKey: ['host-metrics-series'],
    queryFn: async () => {
      const response = await api.get('/metrics')
      return (response.data?.data ?? []) as any[]
    },
    refetchInterval: 10000,
  })

  const stats = data as { hosts?: { total: number }; vms?: { total: number }; containers?: { total: number }; tasks?: { total: number } } | undefined
  const mem = metrics?.memory || {}
  const disk = metrics?.disk || {}
  const chartData = (series ?? []).map((s) => ({
    time: s.ts ? new Date(s.ts).toLocaleTimeString() : '',
    load: s.load ?? 0,
    memUsed: s.memory?.used ? +(s.memory.used / 1024 / 1024 / 1024).toFixed(2) : 0,
  }))

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Hosts" value={stats?.hosts?.total ?? '—'} valueStyle={{ color: 'var(--ovcp-primary)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Virtual Machines" value={stats?.vms?.total ?? '—'} valueStyle={{ color: 'var(--ovcp-success)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Containers" value={stats?.containers?.total ?? '—'} valueStyle={{ color: 'var(--ovcp-info)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Tasks" value={stats?.tasks?.total ?? '—'} valueStyle={{ color: 'var(--ovcp-warning)' }} /></Card>
        </Col>
      </Row>
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Host Load" value={metrics?.load ?? '—'} precision={2} valueStyle={{ color: 'var(--ovcp-primary)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Memory Used" value={mem.used ? `${(mem.used / 1024 / 1024 / 1024).toFixed(1)} GiB` : '—'} valueStyle={{ color: 'var(--ovcp-warning)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Memory Total" value={mem.total ? `${(mem.total / 1024 / 1024 / 1024).toFixed(1)} GiB` : '—'} valueStyle={{ color: 'var(--ovcp-info)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Disk Used" value={disk.used ? `${(disk.used / 1024 / 1024 / 1024).toFixed(1)} GB` : '—'} valueStyle={{ color: 'var(--ovcp-error)' }} /></Card>
        </Col>
      </Row>
      <Card title="Usage over time" style={{ marginTop: 16 }}>
        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
              <XAxis dataKey="time" stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
              <YAxis stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }} />
              <Line type="monotone" dataKey="load" name="Load" stroke="var(--ovcp-primary)" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="memUsed" name="Memory (GiB)" stroke="var(--ovcp-warning)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState title="No metrics yet" description="Metrics will appear as the agent reports them." />
        )}
      </Card>
    </div>
  )
}

export function Tasks() {
  return (
    <div>
      <PageHeader title="Tasks" subtitle="Recent tasks, execution logs, metrics and audit" />
      <Tabs
        items={[
          {
            key: 'recent',
            label: 'Recent Tasks',
            children: (
              <TasksTable<Task>
                endpoint="/tasks"
                queryKey="operations-tasks"
                columns={taskColumns}
                refetchInterval={10000}
                emptyTitle="No recent tasks"
                emptyDescription="Task execution results will appear here."
              />
            ),
          },
          {
            key: 'statistics',
            label: 'Statistics',
            children: <StatisticsTab />,
          },
          {
            key: 'logs',
            label: 'Logs',
            children: (
              <TasksTable<LogEntry>
                endpoint="/logs"
                queryKey="operations-logs"
                columns={logColumns}
                refetchInterval={15000}
                pageSize={50}
                emptyTitle="No logs"
                emptyDescription="Execution logs will appear here."
              />
            ),
          },
          {
            key: 'audit',
            label: 'Audit',
            children: (
              <TasksTable<AuditEntry>
                endpoint="/audit"
                queryKey="operations-audit"
                columns={auditColumns}
                emptyTitle="No audit entries"
                emptyDescription="Audit trail will appear here."
              />
            ),
          },
        ]}
      />
    </div>
  )
}
