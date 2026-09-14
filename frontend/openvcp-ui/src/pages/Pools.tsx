import { Card, Table, Tag, Button, Space, Row, Col, Progress } from 'antd'
import { ReloadOutlined, DatabaseOutlined, ClusterOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { StatPanel } from '../components/StatPanel'
import { EmptyState } from '../components/EmptyState'

interface ComputePool {
  name: string
  type: string
  zone?: string
  hosts: number
  cpuCores: number
  memoryBytes: number
  cpuAllocated: number
  memoryAllocated: number
}

interface StoragePool {
  name: string
  driver: string
  status: string
  totalBytes: number
  usedBytes: number
}

interface ResourcePoolsResponse {
  compute: ComputePool[]
  storage: StoragePool[]
  totals: {
    cpuCores: number
    cpuUsed: number
    memoryTotal: number
    memoryUsed: number
    cpuAllocated: number
    memoryAllocated: number
  }
}

function gb(bytes: number): string {
  return bytes ? `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB` : '—'
}

function pct(used: number, total: number): number {
  if (!total) return 0
  return Math.round((used / total) * 100)
}

export function Pools() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery<ResourcePoolsResponse>({
    queryKey: ['resource-pools'],
    queryFn: () => api.get('/resource-pools').then((r) => (r.data?.data ?? {}) as ResourcePoolsResponse),
    refetchInterval: 15000,
  })

  const totals = data?.totals

  const computeColumns: ColumnType<ComputePool>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 110, render: (t: string) => <Tag color="blue">{t}</Tag> },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 130, render: (z?: string) => z || '—' },
    { title: 'Hosts', dataIndex: 'hosts', key: 'hosts', width: 90 },
    { title: 'CPU Cores', dataIndex: 'cpuCores', key: 'cpuCores', width: 100 },
    { title: 'CPU Allocated', dataIndex: 'cpuAllocated', key: 'cpuAllocated', width: 120, render: (c: number) => `${c}` },
    { title: 'Memory', dataIndex: 'memoryBytes', key: 'memoryBytes', width: 120, render: gb },
    { title: 'Memory Allocated', dataIndex: 'memoryAllocated', key: 'memoryAllocated', width: 150, render: gb },
  ]

  const storageColumns: ColumnType<StoragePool>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Driver', dataIndex: 'driver', key: 'driver', width: 100 },
    {
      title: 'Capacity',
      key: 'capacity',
      width: 240,
      render: (_, r) => (
        <div>
          <Progress percent={pct(r.usedBytes, r.totalBytes)} size="small" status={pct(r.usedBytes, r.totalBytes) >= 90 ? 'exception' : 'normal'} />
          <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>{gb(r.usedBytes)} used of {gb(r.totalBytes)}</span>
        </div>
      ),
    },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={s === 'created' || s === 'available' ? 'success' : 'default'}>{s}</Tag> },
  ]

  return (
    <div>
      <PageHeader
        title="Resource Pools"
        subtitle="Compute clusters and storage pools across the platform"
        actions={<Button size="small" icon={<ReloadOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: ['resource-pools'] })}>Refresh</Button>}
      />
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <StatPanel title="CPU Cores" value={totals?.cpuCores ?? '—'} icon={<ClusterOutlined />} color="var(--ovcp-primary)" sub={totals ? `${totals.cpuUsed} used` : undefined} />
        </Col>
        <Col span={6}>
          <StatPanel title="CPU Allocated" value={totals?.cpuAllocated ?? '—'} icon={<ClusterOutlined />} color="var(--ovcp-info)" sub={totals?.cpuCores ? `${pct(totals.cpuAllocated, totals.cpuCores)}% allocated` : undefined} />
        </Col>
        <Col span={6}>
          <StatPanel title="Memory Total" value={gb(totals?.memoryTotal ?? 0)} icon={<DatabaseOutlined />} color="var(--ovcp-success)" />
        </Col>
        <Col span={6}>
          <StatPanel title="Memory Allocated" value={gb(totals?.memoryAllocated ?? 0)} icon={<DatabaseOutlined />} color="var(--ovcp-warning)" sub={totals?.memoryTotal ? `${pct(totals.memoryAllocated, totals.memoryTotal)}% allocated` : undefined} />
        </Col>
      </Row>
      <Card title="Compute Pools" style={{ marginBottom: 16 }}>
        <Table
          columns={computeColumns}
          dataSource={data?.compute ?? []}
          loading={isLoading}
          rowKey="name"
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: error ? <EmptyState title="Not available" description="The /resource-pools endpoint returned an error." /> : <EmptyState title="No compute pools" description="Compute pools will appear here." /> }}
        />
      </Card>
      <Card title="Storage Pools">
        <Table
          columns={storageColumns}
          dataSource={data?.storage ?? []}
          loading={isLoading}
          rowKey="name"
          pagination={{ pageSize: 20 }}
          locale={{ emptyText: error ? <EmptyState title="Not available" description="The /resource-pools endpoint returned an error." /> : <EmptyState title="No storage pools" description="Storage pools will appear here." /> }}
        />
      </Card>
    </div>
  )
}