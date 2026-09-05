import { Button, Space, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface Integration {
  id: string
  name: string
  type: string
  endpoint: string
  status: string
}

const statusColors: Record<string, string> = {
  connected: 'success',
  disconnected: 'default',
  error: 'error',
}

const columns: ColumnType<Integration>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
  { title: 'Type', dataIndex: 'type', key: 'type', width: 180 },
  { title: 'Endpoint', dataIndex: 'endpoint', key: 'endpoint', width: 220 },
  { title: 'Status', dataIndex: 'status', key: 'status', width: 130, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
  {
    title: 'Actions',
    key: 'actions',
    width: 150,
    render: () => (
      <Space>
        <Button type="link" size="small">Test</Button>
      </Space>
    ),
  },
]

export function Integrations() {
  return (
    <DataTablePage<Integration>
      title="Integrations"
      subtitle="Connections to the OpenVCP Administrator and external systems"
      endpoint="/integrations"
      queryKey="integrations"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Add Integration</Button>}
    />
  )
}
