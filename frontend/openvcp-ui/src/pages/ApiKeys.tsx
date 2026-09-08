import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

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

export function ApiKeys() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<ApiKey[]>({
    queryKey: ['api-keys'],
    queryFn: async () => {
      const response = await api.get('/api-keys')
      return (response.data?.data ?? []) as ApiKey[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['api-keys'] })

  const createMutation = useMutation({
    mutationFn: (values: { name: string }) => api.post('/api-keys', values),
    onSuccess: () => {
      message.success('API key created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const revokeMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api-keys/${id}`),
    onSuccess: () => {
      message.success('API key revoked')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Revoke failed'),
  })

  const columns: ColumnType<ApiKey>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Created', dataIndex: 'created', key: 'created', width: 180, render: (v: string) => v ? new Date(v).toLocaleString() : '—' },
    { title: 'Last Used', dataIndex: 'lastUsed', key: 'lastUsed', width: 180, render: (v: string) => v ? new Date(v).toLocaleString() : '—' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Popconfirm title="Revoke API key?" onConfirm={() => revokeMutation.mutate(record.id)}>
          <Button size="small" type="default" danger icon={<DeleteOutlined />}>Revoke</Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="API Keys"
        subtitle="API credentials for automation and integration"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Create API Key</Button>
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
              <EmptyState title="Not available" description="The /api-keys endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No API keys" description="Create an API key for automation." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Create API Key"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Create"
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. terraform" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
