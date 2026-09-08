import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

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

export function Integrations() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Integration[]>({
    queryKey: ['integrations'],
    queryFn: async () => {
      const response = await api.get('/integrations')
      return (response.data?.data ?? []) as Integration[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['integrations'] })

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/integrations', values),
    onSuccess: () => {
      message.success('Integration added')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/integrations/${id}`),
    onSuccess: () => {
      message.success('Integration removed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<Integration>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 180 },
    { title: 'Endpoint', dataIndex: 'endpoint', key: 'endpoint', width: 240 },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 130, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Popconfirm title="Remove integration?" onConfirm={() => deleteMutation.mutate(record.id)}>
          <Button size="small" type="default" danger icon={<DeleteOutlined />}>Remove</Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Integrations"
        subtitle="Connections to the OpenVCP Administrator and external systems"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Add Integration</Button>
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
              <EmptyState title="Not available" description="The /integrations endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No integrations" description="Add an integration with external systems." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Add Integration"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Add"
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. OpenVCP Administrator" />
          </Form.Item>
          <Form.Item name="type" label="Type">
            <Select
              placeholder="Type"
              options={[
                { value: 'admin', label: 'OpenVCP Administrator' },
                { value: 'observability', label: 'Observability' },
                { value: 'storage', label: 'Storage' },
                { value: 'external', label: 'External' },
              ]}
            />
          </Form.Item>
          <Form.Item name="endpoint" label="Endpoint">
            <Input placeholder="https://..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
