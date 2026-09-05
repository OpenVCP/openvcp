import { Button, Space, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface StoragePool {
  id: string
  name: string
  driver: string
  totalBytes: number
  usedBytes: number
  status: string
}

const statusColors: Record<string, string> = {
  available: 'success',
  degraded: 'warning',
  error: 'error',
}

const columns: ColumnType<StoragePool>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
  { title: 'Driver', dataIndex: 'driver', key: 'driver', width: 120 },
  { title: 'Total', dataIndex: 'totalBytes', key: 'totalBytes', width: 150, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
  { title: 'Used', dataIndex: 'usedBytes', key: 'usedBytes', width: 150, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
  {
    title: 'Free',
    dataIndex: 'usedBytes',
    key: 'free',
    width: 150,
    render: (_, record: StoragePool) => `${((record.totalBytes - record.usedBytes) / 1024 / 1024 / 1024).toFixed(1)} GB`,
  },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  {
    title: 'Actions',
    key: 'actions',
    width: 150,
    render: () => (
      <Space>
        <Button type="link" size="small">Volumes</Button>
      </Space>
    ),
  },
]

export function Storage() {
  return (
    <DataTablePage<StoragePool>
      title="Storage"
      subtitle="Storage pools and volumes"
      endpoint="/storage-pools"
      queryKey="storage-pools"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Create Pool</Button>}
    />
  )
}
