import { useState } from 'react'
import { Button, Card, Table, Tag, Space, Modal, Form, Input, Select, Switch, message, Popconfirm, Tooltip } from 'antd'
import { PlusOutlined, DeleteOutlined, ReloadOutlined, EditOutlined, TeamOutlined } from '@ant-design/icons'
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
  groups: string[]
}

interface Role {
  name: string
  description?: string
}

interface UserGroup {
  id: string
  name: string
  description?: string
  memberCount?: number
}

export function Users() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [editRecord, setEditRecord] = useState<User | null>(null)
  const [groupOpen, setGroupOpen] = useState(false)
  const [groupForm] = Form.useForm()
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => {
      const response = await api.get('/users')
      return (response.data?.data ?? response.data ?? []) as User[]
    },
  })

  const { data: roles = [] } = useQuery<Role[]>({
    queryKey: ['roles'],
    queryFn: async () => {
      const response = await api.get('/users/roles')
      return (response.data ?? []) as Role[]
    },
  })

  const { data: groups = [] } = useQuery<UserGroup[]>({
    queryKey: ['user-groups'],
    queryFn: async () => {
      const response = await api.get('/users/groups')
      return (response.data ?? []) as UserGroup[]
    },
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['users'] })
    queryClient.invalidateQueries({ queryKey: ['user-groups'] })
  }

  const createMutation = useMutation({
    mutationFn: (values: { username: string; email: string; displayName: string; password: string; roles: string[]; groups: string[]; enabled: boolean }) =>
      api.post('/users', values),
    onSuccess: () => {
      message.success('User created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: Record<string, unknown> }) => api.put(`/users/${id}`, values),
    onSuccess: () => {
      message.success('User updated')
      setEditRecord(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.patch(`/users/${id}/enabled`, { enabled }),
    onSuccess: () => {
      message.success('Status updated')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/${id}`),
    onSuccess: () => { message.success('User deleted'); invalidate() },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const createGroupMutation = useMutation({
    mutationFn: (values: { name: string; description?: string }) => api.post('/users/groups', values),
    onSuccess: () => {
      message.success('Group created')
      groupForm.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create group failed'),
  })

  const deleteGroupMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/users/groups/${id}`),
    onSuccess: () => { message.success('Group deleted'); invalidate() },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete group failed'),
  })

  const roleOptions = roles.map((r) => ({ value: r.name, label: r.name }))
  const groupOptions = groups.map((g) => ({ value: g.id, label: g.name }))

  const columns: ColumnType<User>[] = [
    { title: 'Name', dataIndex: 'displayName', key: 'displayName', width: 180 },
    { title: 'Username', dataIndex: 'username', key: 'username', width: 150 },
    { title: 'Email', dataIndex: 'email', key: 'email', width: 210 },
    {
      title: 'Roles',
      dataIndex: 'roles',
      key: 'roles',
      width: 160,
      render: (r: string[]) => r?.map((x) => <Tag color={x === 'ADMIN' ? 'gold' : x === 'OPERATOR' ? 'blue' : 'default'} key={x}>{x}</Tag>),
    },
    { title: 'Groups', dataIndex: 'groups', key: 'groups', width: 150, render: (gs: string[]) => gs?.map((g) => <Tag key={g}>{g}</Tag>) },
    {
      title: 'Status',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 100,
      render: (enabled: boolean) => <Tag color={enabled ? 'success' : 'default'}>{enabled ? 'Active' : 'Inactive'}</Tag>,
    },
    {
      title: 'Active',
      key: 'toggle',
      width: 80,
      render: (_, record) => (
        <Tooltip title={record.enabled ? 'Deactivate user' : 'Activate user'}>
          <Switch checked={record.enabled} size="small" onChange={(checked) => toggleMutation.mutate({ id: record.id, enabled: checked })} />
        </Tooltip>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="default" size="small" icon={<EditOutlined />} onClick={() => { setEditRecord(record); form.setFieldsValue({ ...record, roles: record.roles, groups: record.groups }) }}>Edit</Button>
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
        subtitle="Platform users, roles and groups"
        actions={
          <Space size={8}>
            <Button size="small" icon={<TeamOutlined />} onClick={() => setGroupOpen(true)}>Groups</Button>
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
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) => createMutation.mutate(values)}
          initialValues={{ roles: ['VIEWER'], enabled: true }}
        >
          <Form.Item name="username" label="Username" rules={[{ required: true, message: 'Enter a username' }]}>
            <Input placeholder="e.g. john.doe" />
          </Form.Item>
          <Form.Item name="displayName" label="Display Name" rules={[{ required: true, message: 'Enter a display name' }]}>
            <Input placeholder="e.g. John Doe" />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}>
            <Input placeholder="e.g. john@example.com" />
          </Form.Item>
          <Form.Item name="password" label="Password" rules={[{ required: true, min: 8, message: 'Enter a password (min 8 chars)' }]}>
            <Input.Password placeholder="Password" />
          </Form.Item>
          <Form.Item name="roles" label="Roles">
            <Select mode="multiple" placeholder="Select roles" options={roleOptions} />
          </Form.Item>
          <Form.Item name="groups" label="Groups">
            <Select mode="multiple" placeholder="Select groups" options={groupOptions} allowClear />
          </Form.Item>
          <Form.Item name="enabled" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Edit ${editRecord?.username ?? ''}`}
        open={!!editRecord}
        onCancel={() => setEditRecord(null)}
        onOk={() => form.submit()}
        confirmLoading={updateMutation.isPending}
        okText="Save"
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={(values) => editRecord && updateMutation.mutate({ id: editRecord.id, values })} preserve={false}>
          <Form.Item name="displayName" label="Display Name" rules={[{ required: true, message: 'Enter a display name' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}>
            <Input />
          </Form.Item>
          <Form.Item name="roles" label="Roles">
            <Select mode="multiple" placeholder="Select roles" options={roleOptions} />
          </Form.Item>
          <Form.Item name="groups" label="Groups">
            <Select mode="multiple" placeholder="Select groups" options={groupOptions} allowClear />
          </Form.Item>
          <Form.Item name="password" label="Reset Password">
            <Input.Password placeholder="Leave blank to keep current password" autoComplete="new-password" />
          </Form.Item>
          <Form.Item name="enabled" label="Active" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="User Groups"
        open={groupOpen}
        onCancel={() => setGroupOpen(false)}
        footer={null}
        width={520}
      >
        <Form form={groupForm} layout="inline" style={{ marginBottom: 16 }} onFinish={(values) => createGroupMutation.mutate(values)}>
          <Form.Item name="name" rules={[{ required: true, message: 'Name' }]} style={{ flex: 1 }}>
            <Input placeholder="Group name" />
          </Form.Item>
          <Form.Item name="description" style={{ flex: 2 }}>
            <Input placeholder="Description" />
          </Form.Item>
          <Form.Item>
            <Button type="primary" size="small" htmlType="submit" loading={createGroupMutation.isPending}>Add Group</Button>
          </Form.Item>
        </Form>
        <Table
          size="small"
          rowKey="id"
          dataSource={groups}
          pagination={false}
          columns={[
            { title: 'Name', dataIndex: 'name', key: 'name' },
            { title: 'Description', dataIndex: 'description', key: 'description' },
            { title: 'Members', dataIndex: 'memberCount', key: 'memberCount', width: 90 },
            {
              title: 'Actions',
              key: 'actions',
              width: 80,
              render: (_, record) => (
                <Popconfirm title="Delete group?" onConfirm={() => deleteGroupMutation.mutate(record.id)}>
                  <Button type="default" size="small" danger icon={<DeleteOutlined />}>Delete</Button>
                </Popconfirm>
              ),
            },
          ]}
          locale={{ emptyText: <EmptyState title="No groups" description="Groups group users together." /> }}
        />
      </Modal>
    </div>
  )
}