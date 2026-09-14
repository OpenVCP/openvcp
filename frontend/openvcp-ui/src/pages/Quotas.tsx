import { Card, Table, Tag, Button, Space, Progress } from 'antd'
import { ReloadOutlined, AuditOutlined } from '@ant-design/icons'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Quota {
  id: string
  name: string
  projectName?: string | null
  status: string
  cpuCoresUsed?: number
  memoryBytesUsed?: number
  cpuCoresTotal?: number | null
  memoryBytesTotal?: number | null
  cpuCoresPercent?: number | null
  memoryBytesPercent?: number | null
}

function gb(bytes?: number | null): string {
  return bytes ? `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB` : '—'
}

export function Quotas() {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery<Quota[]>({
    queryKey: ['quotas'],
    queryFn: () => api.get('/quotas').then((r) => (r.data?.data ?? []) as Quota[]),
    refetchInterval: 15000,
  })

  const columns: ColumnType<Quota>[] = [
    { title: 'VDC', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Project', dataIndex: 'projectName', key: 'projectName', width: 160, render: (p?: string | null) => p || '—' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (s: string) => <Tag color={s === 'active' || s === 'provisioned' ? 'success' : 'default'}>{s}</Tag> },
    {
      title: 'CPU',
      key: 'cpu',
      width: 240,
      render: (_, r) => (
        <div>
          <Progress percent={r.cpuCoresPercent ?? 0} size="small" status={(r.cpuCoresPercent ?? 0) >= 90 ? 'exception' : 'normal'} />
          <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
            {r.cpuCoresUsed ?? '—'} / {r.cpuCoresTotal ?? '—'} cores
          </span>
        </div>
      ),
    },
    {
      title: 'Memory',
      key: 'memory',
      width: 240,
      render: (_, r) => (
        <div>
          <Progress percent={r.memoryBytesPercent ?? 0} size="small" status={(r.memoryBytesPercent ?? 0) >= 90 ? 'exception' : 'normal'} />
          <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
            {gb(r.memoryBytesUsed)} / {gb(r.memoryBytesTotal)}
          </span>
        </div>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Quotas"
        subtitle="Allocated vs used resources per virtual data center"
        actions={<Button size="small" icon={<ReloadOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: ['quotas'] })}>Refresh</Button>}
      />
      <Card>
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /quotas endpoint returned an error." />
            ) : (
              <EmptyState title="No quotas" description="Usage per VDC will appear here once VDCs are provisioned." icon={<AuditOutlined />} />
            ),
          }}
        />
      </Card>
    </div>
  )
}