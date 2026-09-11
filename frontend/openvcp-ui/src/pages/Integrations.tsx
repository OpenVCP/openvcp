import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, message, Popconfirm } from 'antd'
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
  pbsServer?: string
  pbsUser?: string
  pbsDatastore?: string
  pbsFingerprint?: string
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
      message.success('PBS integration added')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/integrations/${id}`),
    onSuccess: () => {
      message.success('PBS integration removed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<Integration>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 80, render: () => <Tag color="blue">PBS</Tag> },
    { title: 'PBS Server', dataIndex: 'pbsServer', key: 'pbsServer', width: 200 },
    { title: 'User', dataIndex: 'pbsUser', key: 'pbsUser', width: 140 },
    { title: 'Datastore', dataIndex: 'pbsDatastore', key: 'pbsDatastore', width: 140 },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 130, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Popconfirm title="Remove PBS integration?" onConfirm={() => deleteMutation.mutate(record.id)}>
          <Button size="small" type="default" danger icon={<DeleteOutlined />}>Remove</Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Integrations"
        subtitle="Proxmox Backup Server (PBS) connections for backup and restore"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Add PBS</Button>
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
              <EmptyState title="Not available" description="The /integrations endpoint returned an error." />
            ) : (
              <EmptyState title="No PBS integrations" description="Add a Proxmox Backup Server connection." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Add Proxmox Backup Server"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Add"
        width={560}
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. pbs-backup" />
          </Form.Item>
          <Form.Item name="endpoint" label="API Endpoint" rules={[{ required: true, message: 'Enter PBS API endpoint' }]}>
            <Input placeholder="https://pbs.example.com:8007/api2/json" />
          </Form.Item>
          <Form.Item name="pbsServer" label="PBS Server" rules={[{ required: true, message: 'Enter PBS server' }]}>
            <Input placeholder="pbs.example.com" />
          </Form.Item>
          <Form.Item name="pbsUser" label="User" rules={[{ required: true, message: 'Enter PBS user' }]}>
            <Input placeholder="root@pam" />
          </Form.Item>
          <Form.Item name="pbsDatastore" label="Datastore" rules={[{ required: true, message: 'Enter datastore name' }]}>
            <Input placeholder="datastore1" />
          </Form.Item>
          <Form.Item name="pbsFingerprint" label="Fingerprint (SHA256)" rules={[{ required: true, message: 'Enter server fingerprint' }]}>
            <Input placeholder="sha256:xx:xx:xx..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
