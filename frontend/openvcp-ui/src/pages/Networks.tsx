import { Button, Space, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface Network {
  id: string
  name: string
  type: string
  cidr: string
  status: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  inactive: 'default',
  error: 'error',
}

const columns: ColumnType<Network>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
  { title: 'Type', dataIndex: 'type', key: 'type', width: 120 },
  { title: 'CIDR', dataIndex: 'cidr', key: 'cidr', width: 180 },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  {
    title: 'Actions',
    key: 'actions',
    width: 150,
    render: () => (
      <Space>
        <Button type="link" size="small">Details</Button>
      </Space>
    ),
  },
]

export function Networks() {
  return (
    <DataTablePage<Network>
      title="Networks"
      subtitle="Virtual and physical networks"
      endpoint="/networks"
      queryKey="networks"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Create Network</Button>}
    />
  )
}
