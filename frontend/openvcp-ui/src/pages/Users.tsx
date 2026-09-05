import { Button, Space, Tag } from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { ColumnType } from 'antd/es/table'
import { DataTablePage } from '../components/DataTablePage'

interface User {
  id: string
  username: string
  email: string
  displayName: string
  enabled: boolean
  roles: string[]
}

const columns: ColumnType<User>[] = [
  { title: 'Name', dataIndex: 'displayName', key: 'displayName', width: 180 },
  { title: 'Username', dataIndex: 'username', key: 'username', width: 150 },
  { title: 'Email', dataIndex: 'email', key: 'email', width: 220 },
  { title: 'Roles', dataIndex: 'roles', key: 'roles', width: 180, render: (roles: string[]) => roles?.map((r) => <Tag key={r}>{r}</Tag>) },
  { title: 'Status', dataIndex: 'enabled', key: 'enabled', width: 110, render: (enabled: boolean) => <Tag color={enabled ? 'success' : 'default'}>{enabled ? 'Active' : 'Inactive'}</Tag> },
  {
    title: 'Actions',
    key: 'actions',
    width: 160,
    render: () => (
      <Space>
        <Button type="link" size="small" icon={<EditOutlined />}>Edit</Button>
        <Button type="link" size="small" danger icon={<DeleteOutlined />}>Delete</Button>
      </Space>
    ),
  },
]

export function Users() {
  return (
    <DataTablePage<User>
      title="Users"
      subtitle="Platform users and role assignments"
      endpoint="/users"
      queryKey="users"
      columns={columns}
      rowKey="id"
      actions={<Button type="primary" size="small" icon={<PlusOutlined />}>Add User</Button>}
    />
  )
}
