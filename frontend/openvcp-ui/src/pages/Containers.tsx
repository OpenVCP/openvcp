import { Button, Space, Tag } from 'antd'
import { PlusOutlined, PlayCircleOutlined, StopOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface Container {
  id: string
  name: string
  status: string
  type: string
  cpu: number
  memory: number
  host: string
  ip: string
}

const statusColors: Record<string, string> = {
  running: 'success',
  stopped: 'default',
  starting: 'processing',
  stopping: 'processing',
  paused: 'warning',
  error: 'error',
}

const columns: ColumnType<Container>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  { title: 'Type', dataIndex: 'type', key: 'type', width: 120 },
  { title: 'CPU', dataIndex: 'cpu', key: 'cpu', width: 80, render: (cpu: number) => `${cpu} vCPU` },
  { title: 'Memory', dataIndex: 'memory', key: 'memory', width: 100, render: (mem: number) => `${(mem / 1024).toFixed(1)} GB` },
  { title: 'Host', dataIndex: 'host', key: 'host', width: 150 },
  { title: 'IP', dataIndex: 'ip', key: 'ip', width: 150 },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    render: () => (
      <Space>
        <Button type="link" icon={<PlayCircleOutlined />} size="small">Start</Button>
        <Button type="link" icon={<StopOutlined />} size="small" danger>Stop</Button>
        <Button type="link" icon={<ReloadOutlined />} size="small">Restart</Button>
        <Button type="link" icon={<DeleteOutlined />} size="small" danger>Delete</Button>
      </Space>
    ),
  },
]

export function Containers() {
  const ecosystem = 'openvcp, openvcp-api, openvcp-appliance, openvcp-db, openvcp-docs, openvcp-manager, openvcp-observability, openvcp-terraform, openvcp-ui, openvdc, openvp'

  return (
    <DataTablePage<Container>
      title="Containers"
      subtitle="Linux containers managed by OpenVCP"
      endpoint="/instances?type=container"
      queryKey="containers"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Create Container</Button>}
      emptyTitle="No containers"
      emptyDescription={`Incus containers (e.g. ${ecosystem}) will appear here once the instances API is available.`}
    />
  )
}
