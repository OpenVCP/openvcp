import { useState } from 'react'
import { Button, Card, Table, Tag, Space, Modal, Form, Input, Select, Switch, message, Popconfirm } from 'antd'
import { PlusOutlined, DeleteOutlined, ReloadOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface User {
  id: string
  username: string
  email: string
  displayName: string
  enabled: boolean
  roles: string[]
}

const ALL_ROLES = ['admin', 'operator', 'viewer']

export function Users() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users')
      return (response.data?.data ?? response.data ?? []) as User[]
    },
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['users'] })

  const createMutation = useMutation({
    mutationFn: (values: { username: string; email: string; displayName: string; password: string; roles: string[]; enabled: boolean }) =>
      api.post('/users', {
        username: values.username,
        email: values.email,
        displayName: values.displayName,
        password: values.password,
        roles: values.roles,
        enabled: values.enabled,
      }),
    onSuccess: () => {
      message.success('User created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => { message.success('User deleted'); invalidate() },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<User>[] = [
    { title: 'Name', dataIndex: 'displayName', key: 'displayName', width: 180 },
    { title: 'Username', dataIndex: 'username', key: 'username', width: 150 },
    { title: 'Email', dataIndex: 'email', key: 'email', width: 220 },
    { title: 'Roles', dataIndex: 'roles', key: 'roles', width: 180, render: (roles: string[]) => roles?.map((r) => <Tag key={r}>{r}</Tag>) },
    { title: 'Status', dataIndex: 'enabled', key: 'enabled', width: 110, render: (enabled: boolean) => <Tag color={enabled ? 'success' : 'default'}>{enabled ? 'Active' : 'Inactive'}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      render: (_, record) => (
        <Space>
          <Popconfirm title="Delete user?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button type="default" size="small" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Platform users and role assignments"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Add User</Button>
          </Space>
        }
      />
      <Card>
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /users endpoint returned an error." />
            ) : (
              <EmptyState title="No users" description="Users will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Add User"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Create"
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)} initialValues={{ roles: ['viewer'], enabled: true }}>
          <Form.Item name="username" label="Username" rules={[{ required: true, message: 'Enter a username' }]}>
            <Input placeholder="e.g. john.doe" />
          </Form.Item>
          <Form.Item name="displayName" label="Display Name" rules={[{ required: true, message: 'Enter a display name' }]}>
            <Input placeholder="e.g. John Doe" />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}>
            <Input placeholder="e.g. john@example.com" />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, min: 4, message: 'Enter a password (min 4 chars)' }]}>
            <Input.Password placeholder="Password" />
          </Form.Item>
          <Form.Item name="roles" label="Roles">
            <Select mode="multiple" placeholder="Select roles" options={ALL_ROLES.map((r) => ({ value: r, label: r }))} />
          </Form.Item>
          <Form.Item name="enabled" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
