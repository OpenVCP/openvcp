import { Card, Table, Tag, Row, Col, Statistic } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../../services/api'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

interface EventEntry {
  id: string
  type: string
  severity: string
  source: string
  message: string
  targetName: string
  createdAt: string
}

const severityColors: Record<string, string> = {
  info: 'info',
  warning: 'warning',
  warn: 'warning',
  error: 'error',
  critical: 'error',
  debug: 'default',
}

const typeColors: Record<string, string> = {
  zone: 'blue',
  host: 'purple',
  cluster: 'geekblue',
  instance: 'cyan',
  container: 'cyan',
  storage: 'green',
  network: 'orange',
  task: 'gold',
  vdc: 'magenta',
  user: 'lime',
  security: 'red',
}

export function ObservabilityEvents() {
  const { data, isLoading, error } = useQuery<EventEntry[]>({
    queryKey: ['obs-events'],
    queryFn: async () => {
      const response = await api.get('/events?limit=200')
      const payload = response.data?.data ?? response.data
      return Array.isArray(payload) ? (payload as EventEntry[]) : []
    },
    refetchInterval: 15000,
  })

  const events = data ?? []
  const totalByType = new Map<string, number>()
  for (const e of events) {
    totalByType.set(e.type, 1 + (totalByType.get(e.type) ?? 0))
  }

  const columns: ColumnType<EventEntry>[] = [
    {
      title: 'Timestamp',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 200,
      sorter: (a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''),
      render: (ts: string) => (ts ? new Date(ts).toLocaleString() : '—'),
    },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 130,
      render: (type: string) => <Tag color={typeColors[type] || 'default'}>{type}</Tag>,
    },
    {
      title: 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 110,
      render: (sev: string) => <Tag color={severityColors[sev] || 'default'}>{sev}</Tag>,
    },
    { title: 'Source', dataIndex: 'source', key: 'source', width: 170 },
    {
      title: 'Message',
      dataIndex: 'message',
      key: 'message',
      render: (msg: string) => <span style={{ whiteSpace: 'pre-wrap' }}>{msg}</span>,
    },
    { title: 'Target', dataIndex: 'targetName', key: 'targetName', width: 140 },
  ]

  return (
    <div>
      <PageHeader title="Events" subtitle="Operational events emitted by the platform." />
      {!error && events.length > 0 && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={12} lg={4}>
            <Card><Statistic title="Total events" value={events.length} valueStyle={{ color: 'var(--ovcp-primary)' }} /></Card>
          </Col>
          {Array.from(totalByType.entries()).slice(0, 5).map(([type, count]) => (
            <Col xs={12} lg={4} key={type}>
              <Card><Statistic title={`${type}`} value={count} valueStyle={{ color: 'var(--ovcp-info)' }} /></Card>
            </Col>
          ))}
        </Row>
      )}
      <Card>
        <Table
          columns={columns}
          dataSource={events}
          loading={isLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 50 }}
          locale={{
            emptyText: error ? (
              <EmptyState
                title="Events not available"
                description="Unable to load events from the platform."
              />
            ) : (
              <EmptyState title="No events" description="Operational events will appear here as they are emitted." />
            ),
          }}
        />
      </Card>
    </div>
  )
}