import { Card, Table, Tag, Tabs, Row, Col, Statistic } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell } from 'recharts'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

const chartColors = ['#1677ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1', '#13c2c2', '#eb2f96', '#fa8c16', '#2f54eb', '#a0d911', '#f5222d', '#08979c']

function BarChartWrapper({ data, bars, xKey, height }: { data: any[]; bars: { key: string; fill: string }[]; xKey: string; height: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
        <XAxis dataKey={xKey} stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
        <Tooltip contentStyle={{ background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }} />
        {bars.map((b, i) => (
          <Bar key={i} dataKey={b.key} name={b.key} fill={b.fill} radius={[4, 4, 0, 0]} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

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
  const { data, error } = useQuery({
    queryKey: ['operations-tasks-statistics'],
    queryFn: async () => {
      const response = await api.get('/tasks/statistics')
      return response.data?.data
    },
    refetchInterval: 15000,
  })

  const { data: series } = useQuery<any[]>({
    queryKey: ['host-metrics-series'],
    queryFn: async () => {
      const response = await api.get('/metrics')
      return (response.data?.data ?? []) as any[]
    },
    refetchInterval: 10000,
  })

  const stats = (data ?? {}) as {
    total?: number
    running?: number
    success?: number
    failed?: number
    pending?: number
    cancelled?: number
    last7days?: number
    byStatus?: { status: string; count: number }[]
    byType?: { type: string; count: number }[]
    byDay?: { date: string; count: number }[]
  }

  const successRate = stats.total
    ? ((stats.success ?? 0) / stats.total) * 100
    : 0
  const chartData = (stats.byDay ?? []).map((d) => ({
    date: d.date ? new Date(d.date + 'T00:00:00').toLocaleDateString() : d.date,
    count: d.count,
  }))

  return (
    <div>
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Total Tasks" value={stats.total ?? '—'} valueStyle={{ color: 'var(--ovcp-primary)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Successful" value={stats.success ?? '—'} valueStyle={{ color: 'var(--ovcp-success)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Running" value={stats.running ?? '—'} valueStyle={{ color: 'var(--ovcp-warning)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Failed" value={stats.failed ?? '—'} valueStyle={{ color: 'var(--ovcp-error)' }} /></Card>
        </Col>
      </Row>
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Success Rate" value={successRate} precision={1} suffix="%" valueStyle={{ color: 'var(--ovcp-success)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Pending" value={stats.pending ?? '—'} valueStyle={{ color: 'var(--ovcp-info)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Cancelled" value={stats.cancelled ?? '—'} valueStyle={{ color: 'var(--ovcp-text-secondary)' }} /></Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card><Statistic title="Last 7 Days" value={stats.last7days ?? '—'} valueStyle={{ color: 'var(--ovcp-primary)' }} /></Card>
        </Col>
      </Row>
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <Card title="Tasks by day">
            {error && <div style={{ color: 'var(--ovcp-error)', padding: 8 }}>Failed to load statistics.</div>}
            {!error && chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
                  <XAxis dataKey="date" stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }} />
                  <Bar dataKey="count" name="Tasks" fill="var(--ovcp-primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              !error && <EmptyState title="No task data" description="Task statistics will appear as tasks are executed." />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={10}>
          <Card title="Tasks by type">
            {!error && (stats.byType ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={stats.byType ?? []}
                    dataKey="count"
                    nameKey="type"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label={(entry: any) => entry.type}
                  >
                    {chartColors.map((color, i) => (
                      <Cell key={i} fill={color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              !error && <EmptyState title="No task data" description="Task statistics will appear as tasks are executed." />
            )}
          </Card>
        </Col>
      </Row>
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={12}>
          <Card title="Tasks by status">
            {!error && (stats.byStatus ?? []).length > 0 ? (
              <BarChartWrapper
                data={stats.byStatus ?? []}
                bars={[{ key: 'count', fill: 'var(--ovcp-warning)' }]}
                xKey="status"
                height={180}
              />
            ) : (
              !error && <EmptyState title="No task data" description="Task statistics will appear as tasks are executed." />
            )}
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Recent task series">
            {!error && (series ?? []).length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <LineChart data={(series ?? []).map((s) => ({
                  time: s.ts ? new Date(s.ts).toLocaleTimeString() : '',
                  load: s.load ?? 0,
                }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
                  <XAxis dataKey="time" stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
                  <YAxis stroke="var(--ovcp-text-secondary)" tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }} />
                  <Line type="monotone" dataKey="load" name="Host load" stroke="var(--ovcp-primary)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              !error && <EmptyState title="No metrics yet" description="Host metrics will appear as the agent reports them." />
            )}
          </Card>
        </Col>
      </Row>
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
