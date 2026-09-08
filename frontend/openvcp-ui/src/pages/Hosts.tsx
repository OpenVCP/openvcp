import { Button, Space, Tag } from 'antd'
import { PlusOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface Host {
  id: string
  name: string
  status: string
  cpuCores: number
  cpuThreads: number
  memoryBytes: number
  zone: string
  agentVersion: string
  engineVersion: string
  engineStatus: string
}

const statusColors: Record<string, string> = {
  online: 'success',
  offline: 'error',
  maintenance: 'warning',
  error: 'error',
  unknown: 'default',
}

const engineColors: Record<string, string> = {
  up: 'success',
  down: 'error',
  unknown: 'default',
}

const columns: ColumnType<Host>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  { title: 'Runtime', dataIndex: 'engineStatus', key: 'engineStatus', width: 100, render: (status: string) => <Tag color={engineColors[status] || 'default'}>{status}</Tag> },
  { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 100 },
  { title: 'CPU', dataIndex: 'cpuCores', key: 'cpuCores', width: 110, render: (cores: number, record: Host) => `${cores} / ${record.cpuThreads} threads` },
  { title: 'Memory', dataIndex: 'memoryBytes', key: 'memoryBytes', width: 120, render: (mem: number) => `${(mem / 1024 / 1024 / 1024).toFixed(1)} GB` },
  { title: 'Agent', dataIndex: 'agentVersion', key: 'agentVersion', width: 110 },
  { title: 'Version', dataIndex: 'engineVersion', key: 'engineVersion', width: 110 },
  {
    title: 'Actions',
    key: 'actions',
    width: 150,
    render: () => (
      <Space>
        <Button type="link" icon={<SettingOutlined />} size="small">Config</Button>
        <Button type="link" icon={<ReloadOutlined />} size="small">Reboot</Button>
      </Space>
    ),
  },
]

export function Hosts() {
  return (
    <DataTablePage<Host>
      title="Hosts"
      subtitle="Compute hosts managed by OpenVCP"
      endpoint="/hosts"
      queryKey="hosts"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Register Host</Button>}
    />
  )
}
