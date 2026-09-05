import { Button, Space, Tag } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface Role {
  id: string
  name: string
  description: string
  permissions: number
  builtin: boolean
}

const columns: ColumnType<Role>[] = [
  { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
  { title: 'Description', dataIndex: 'description', key: 'description', width: 280 },
  { title: 'Permissions', dataIndex: 'permissions', key: 'permissions', width: 130 },
  { title: 'Type', dataIndex: 'builtin', key: 'builtin', width: 110, render: (builtin: boolean) => <Tag color={builtin ? 'processing' : 'default'}>{builtin ? 'Built-in' : 'Custom'}</Tag> },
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

export function Roles() {
  return (
    <DataTablePage<Role>
      title="Roles"
      subtitle="Role-based access control"
      endpoint="/roles"
      queryKey="roles"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Add Role</Button>}
    />
  )
}
