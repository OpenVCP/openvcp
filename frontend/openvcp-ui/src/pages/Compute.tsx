import { Card, Table, Button, Space, Row, Col, Progress } from 'antd'
import { ReloadOutlined, DashboardOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { StatPanel } from '../components/StatPanel'
import { EmptyState } from '../components/EmptyState'

interface ComputeHost {
  name: string
  zone?: string
  hosts: number
  cpuCores: number
  cpuUsed: number
  memoryBytes: number
  memoryUsed: number
  cpuAllocated: number
  memoryAllocated: number
}

interface ComputeOverview {
  totalCores: number
  totalMemoryBytes: number
  allocatedCores: number
  allocatedMemoryBytes: number
  serverCpuTotal: number
  serverCpuUsed: number
  serverMemoryTotal: number
  serverMemoryUsed: number
  byHost: ComputeHost[]
}

function gb(bytes: number): string {
  return bytes ? `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB` : '—'
}

function pct(used: number, total: number): number {
  if (!total) return 0
  return Math.round((used / total) * 100)
}

export function Compute() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery<ComputeOverview>({
    queryKey: ['compute'],
    queryFn: () => api.get('/compute').then((r) => (r.data?.data ?? {}) as ComputeOverview),
    refetchInterval: 15000,
  })

  const byHost = data?.byHost ?? []

  const columns: ColumnType<ComputeHost>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 130, render: (z?: string) => z || '—' },
    { title: 'Host Instances', dataIndex: 'hosts', key: 'hosts', width: 130 },
    {
      title: 'CPU',
      key: 'cpu',
      width: 240,
      render: (_, r) => (
        <div>
          <Progress percent={r.cpuCores ? Math.round((r.cpuUsed / r.cpuCores) * 100) : 0} size="small" />
          <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>{r.cpuUsed} / {r.cpuCores} cores (allocated {r.cpuAllocated})</span>
        </div>
      ),
    },
    {
      title: 'Memory',
      key: 'memory',
      width: 240,
      render: (_, r) => (
        <div>
          <Progress percent={r.memoryBytes ? Math.round((r.memoryUsed / r.memoryBytes) * 100) : 0} size="small" />
          <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>{gb(r.memoryUsed)} / {gb(r.memoryBytes)} (allocated {gb(r.memoryAllocated)})</span>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Compute"
        subtitle="CPU and memory allocation across hypervisors"
        actions={<Button size="small" icon={<ReloadOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: ['compute'] })}>Refresh</Button>}
      />
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <StatPanel title="Physical Cores" value={data?.serverCpuTotal ?? '—'} icon={<DashboardOutlined />} color="var(--ovcp-primary)" sub={data ? `${data.serverCpuUsed} in use` : undefined} />
        </Col>
        <Col span={6}>
          <StatPanel title="Allocated Cores" value={data?.allocatedCores ?? '—'} icon={<DashboardOutlined />} color="var(--ovcp-info)" sub={data?.allocatedCores ? `${pct(data.allocatedCores, data.serverCpuTotal)}% allocated` : undefined} />
        </Col>
        <Col span={6}>
          <StatPanel title="Physical Memory" value={gb(data?.serverMemoryTotal ?? 0)} icon={<DashboardOutlined />} color="var(--ovcp-success)" sub={data ? `${gb(data.serverMemoryUsed)} in use` : undefined} />
        </Col>
        <Col span={6}>
          <StatPanel title="Allocated Memory" value={gb(data?.allocatedMemoryBytes ?? 0)} icon={<DashboardOutlined />} color="var(--ovcp-warning)" sub={data?.serverMemoryTotal ? `${pct(data.allocatedMemoryBytes, data.serverMemoryTotal)}% allocated` : undefined} />
        </Col>
      </Row>
      <Card title="Hosts">
        <Table
          columns={columns}
          dataSource={byHost}
          loading={isLoading}
          rowKey="name"
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: error ? <EmptyState title="Not available" description="The /compute endpoint returned an error." /> : <EmptyState title="No hosts" description="No compute hosts detected." /> }}
        />
      </Card>
    </div>
  )
}