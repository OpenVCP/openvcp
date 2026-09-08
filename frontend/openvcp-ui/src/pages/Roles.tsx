import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, InputNumber, Switch, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Role {
  id: string
  name: string
  description: string
  permissions: number
  builtin: boolean
}

export function Roles() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Role[]>({
    queryKey: ['roles'],
    queryFn: async () => {
      const response = await api.get('/roles')
      return (response.data?.data ?? []) as Role[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['roles'] })

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/roles', values),
    onSuccess: () => {
      message.success('Role created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/roles/${id}`),
    onSuccess: () => {
      message.success('Role deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<Role>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Description', dataIndex: 'description', key: 'description', width: 260 },
    { title: 'Permissions', dataIndex: 'permissions', key: 'permissions', width: 130 },
    { title: 'Type', dataIndex: 'builtin', key: 'builtin', width: 110, render: (b: boolean) => <Tag color={b ? 'processing' : 'default'}>{b ? 'Built-in' : 'Custom'}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Popconfirm title="Delete role?" onConfirm={() => deleteMutation.mutate(record.id)}>
          <Button size="small" type="default" danger icon={<DeleteOutlined />} disabled={record.builtin}>Delete</Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Roles"
        subtitle="Role-based access control"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Add Role</Button>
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
              <EmptyState title="Not available" description="The /roles endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No roles" description="Platform roles will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Add Role"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Create"
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a role name' }]}>
            <Input placeholder="e.g. OPERATOR" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Description" />
          </Form.Item>
          <Form.Item name="permissions" label="Permissions" initialValue={0}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="builtin" label="Built-in" valuePropName="checked" initialValue={false}>
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
