import { Button, Space, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface ApiKey {
  id: string
  name: string
  created: string
  lastUsed: string
  status: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  revoked: 'default',
  expired: 'warning',
}

const columns: ColumnType<ApiKey>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
  { title: 'Created', dataIndex: 'created', key: 'created', width: 180 },
  { title: 'Last Used', dataIndex: 'lastUsed', key: 'lastUsed', width: 180 },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  {
    title: 'Actions',
    key: 'actions',
    width: 150,
    render: () => (
      <Space>
        <Button type="link" size="small">Revoke</Button>
      </Space>
    ),
  },
]

export function ApiKeys() {
  return (
    <DataTablePage<ApiKey>
      title="API Keys"
      subtitle="API credentials for automation and integration"
      endpoint="/api-keys"
      queryKey="api-keys"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Create API Key</Button>}
    />
  )
}
