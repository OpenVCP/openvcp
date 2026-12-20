import { Alert, Card, Table, Tag } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { z } from 'zod'
import { api } from '../services/api'

const count = z.number().int().nonnegative()
const observed = z.object({
  visibleCPUs: count.positive(),
  availableMemoryBytes: count,
  availableDiskBytes: count,
})

export const inventory = z.object({
  data: z.array(z.object({
    id: z.string().min(1),
    state: z.enum(['ONLINE', 'OFFLINE', 'DEGRADED', 'MAINTENANCE']),
    lastHeartbeat: z.string().datetime({ offset: true }).optional(),
    observed: observed.optional(),
    kvm: z.boolean().optional(),
  })),
})

type ComputeNode = z.infer<typeof inventory>['data'][number]
const stateColors = {
  ONLINE: 'success',
  OFFLINE: 'error',
  DEGRADED: 'warning',
  MAINTENANCE: 'default',
}

function gib(bytes?: number) {
  if (bytes === undefined) return '—'
  if (bytes > 0 && bytes < 0.01 * 2 ** 30) return '< 0.01 GiB'
  return (bytes / 2 ** 30).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' GiB'
}

export function NodeMeasurements({ node }: { node: ComputeNode }) {
  if (node.state !== 'ONLINE' || !node.observed) return <>Unavailable</>
  const { visibleCPUs, availableMemoryBytes, availableDiskBytes } = node.observed
  return <>{visibleCPUs} CPUs · {gib(availableMemoryBytes)} memory · {gib(availableDiskBytes)} disk</>
}

export function MachineAccess({ node }: { node: ComputeNode }) {
  if (node.state !== 'ONLINE' || node.kvm === undefined) return <>Unavailable</>
  return node.kvm ? <Tag color="success">Confirmed</Tag> : <Tag>Unconfirmed</Tag>
}

export function ComputeNodes() {
  const query = useQuery({
    queryKey: ['clusters', 'native-nodes'],
    queryFn: async ({ signal }) => {
      const response = await api.get<unknown>('/cluster/nodes', { signal, timeout: 8000 })
      return inventory.parse(response.data).data
    },
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  const denied = isAxiosError(query.error) && query.error.response?.status === 403
  return (
    <Card title="Native compute nodes" style={{ marginBottom: 16 }}>
      {query.isError || query.isPaused ? (
        <Alert
          type="warning"
          showIcon
          message={denied ? 'Administrator access required' : 'Node inventory unavailable'}
          description={denied ? undefined : 'Check the Manager connection and cluster configuration.'}
        />
      ) : (
        <Table<ComputeNode>
          rowKey="id"
          size="small"
          loading={query.isLoading}
          dataSource={query.data}
          locale={{ emptyText: 'No compute nodes enrolled' }}
          scroll={{ x: 740 }}
          pagination={{ hideOnSinglePage: true, pageSize: 20 }}
          columns={[
            { title: 'Node', dataIndex: 'id' },
            { title: 'State', render: (_, node) => <Tag color={stateColors[node.state]}>{node.state}</Tag> },
            { title: 'Hardware acceleration access', render: (_, node) => <MachineAccess node={node} /> },
            { title: 'Last heartbeat', render: (_, node) => node.lastHeartbeat
              ? <time dateTime={node.lastHeartbeat}>{new Date(node.lastHeartbeat).toLocaleString()}</time>
              : 'Not received' },
            { title: 'Visible CPUs and available resources', render: (_, node) => <NodeMeasurements node={node} /> },
          ]}
        />
      )}
    </Card>
  )
}
