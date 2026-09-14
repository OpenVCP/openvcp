import { Card, Table, Button, Space, Row, Col, Progress } from 'antd'
import { ReloadOutlined, DatabaseOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { StatPanel } from '../components/StatPanel'
import { EmptyState } from '../components/EmptyState'

interface MemoryHost {
  name: string
  zone?: string
  memoryTotal: number
  memoryUsed: number
}

interface MemoryOverview {
  totalBytes: number
  hosts: MemoryHost[]
}

function gb(bytes: number): string {
  return bytes ? `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB` : '—'
}

export function Memory() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery<MemoryOverview>({
    queryKey: ['memory'],
    queryFn: () => api.get('/memory').then((r) => (r.data ?? {}) as MemoryOverview),
    refetchInterval: 15000,
  })

  const hosts = data?.hosts ?? []

  const columns: ColumnType<MemoryHost>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 220 },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 160, render: (z?: string) => z || '—' },
    {
      title: 'Memory',
      key: 'memory',
      width: 280,
      render: (_, r) => (
        <div>
          <Progress percent={r.memoryTotal ? Math.round((r.memoryUsed / r.memoryTotal) * 100) : 0} size="small" status={(r.memoryTotal && (r.memoryUsed / r.memoryTotal) >= 0.9) ? 'exception' : 'normal'} />
          <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>{gb(r.memoryUsed)} used of {gb(r.memoryTotal)}</span>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Memory"
        subtitle="Memory allocation and usage across platforms"
        actions={<Button size="small" icon={<ReloadOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: ['memory'] })}>Refresh</Button>}
      />
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}>
          <StatPanel title="Total Memory" value={gb(data?.totalBytes ?? 0)} icon={<DatabaseOutlined />} color="var(--ovcp-success)" sub={`across ${hosts.length} host(s)`} />
        </Col>
      </Row>
      <Card title="Hosts">
        <Table
          columns={columns}
          dataSource={hosts}
          loading={isLoading}
          rowKey="name"
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: error ? <EmptyState title="Not available" description="The /memory endpoint returned an error." /> : <EmptyState title="No hosts" description="No memory allocation data available." /> }}
        />
      </Card>
    </div>
  )
}