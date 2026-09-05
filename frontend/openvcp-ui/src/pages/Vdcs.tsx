import { Button, Space, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface Vdc {
  id: string
  name: string
  tenant: string
  vms: number
  containers: number
  cpuCores: number
  memoryBytes: number
  storageBytes: number
  status: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  degraded: 'warning',
  suspended: 'default',
  error: 'error',
}

const columns: ColumnType<Vdc>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
  { title: 'Tenant', dataIndex: 'tenant', key: 'tenant', width: 150 },
  { title: 'VMs', dataIndex: 'vms', key: 'vms', width: 90 },
  { title: 'Containers', dataIndex: 'containers', key: 'containers', width: 110 },
  { title: 'CPU', dataIndex: 'cpuCores', key: 'cpuCores', width: 90, render: (c: number) => `${c} cores` },
  { title: 'Memory', dataIndex: 'memoryBytes', key: 'memoryBytes', width: 120, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
  { title: 'Storage', dataIndex: 'storageBytes', key: 'storageBytes', width: 120, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  {
    title: 'Actions',
    key: 'actions',
    width: 150,
    render: () => (
      <Space>
        <Button type="link" size="small">View</Button>
      </Space>
    ),
  },
]

export function Vdcs() {
  return (
    <DataTablePage<Vdc>
      title="Virtual Data Centers"
      subtitle="Resource pools and quotas per tenant"
      endpoint="/vdcs"
      queryKey="vdcs"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Add VDC</Button>}
    />
  )
}
