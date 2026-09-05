import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Dropdown, Modal, Form, Input, Select, message } from 'antd'
import { PlusOutlined, MoreOutlined, ReloadOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Container {
  id: string
  name: string
  status: string
  type: string
  cpu: number
  memory: number
  host: string
  ip: string
}

const statusColors: Record<string, string> = {
  running: 'success',
  stopped: 'default',
  starting: 'processing',
  stopping: 'processing',
  paused: 'warning',
  error: 'error',
}

const ecosystem = 'openvcp, openvcp-api, openvcp-appliance, openvcp-db, openvcp-docs, openvcp-manager, openvcp-observability, openvcp-terraform, openvcp-ui, openvdc, openvp'

export function Containers() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Container[]>({
    queryKey: ['containers'],
    queryFn: async () => {
      const response = await api.get('/instances?type=container')
      return (response.data?.data ?? []) as Container[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['containers'] })

  const lifecycleMutation = useMutation({
    mutationFn: ({ name, op }: { name: string; op: string }) => api.post(`/instances/${name}/${op}`),
    onSuccess: () => {
      message.success('Operation completed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Operation failed'),
  })

  const createMutation = useMutation({
    mutationFn: (values: { name: string; image: string }) =>
      api.post('/instances', { ...values, type: 'container' }),
    onSuccess: () => {
      message.success('Container creation started')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const columns: ColumnType<Container>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 100 },
    { title: 'CPU', dataIndex: 'cpu', key: 'cpu', width: 90, render: (c: number) => `${c} vCPU` },
    { title: 'Memory', dataIndex: 'memory', key: 'memory', width: 110, render: (m: number) => `${(m / 1024 / 1024 / 1024).toFixed(1)} GB` },
    { title: 'IP', dataIndex: 'ip', key: 'ip', width: 140 },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_, record) => {
        const menuItems = [
          { key: 'start', label: 'Power On' },
          { key: 'stop', label: 'Power Off' },
          { key: 'restart', label: 'Restart' },
          { key: 'reset', label: 'Reset', danger: true },
          { type: 'divider' as const },
          { key: 'snapshot', label: 'Snapshot' },
          { key: 'delete', label: 'Delete', danger: true },
        ]
        return (
          <Dropdown
            menu={{
              items: menuItems,
              onClick: ({ key }) => lifecycleMutation.mutate({ name: record.name, op: key }),
            }}
          >
            <Button size="small" icon={<MoreOutlined />}>Actions</Button>
          </Dropdown>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Containers"
        subtitle="Linux containers managed by OpenVCP"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Create Container</Button>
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
              <EmptyState title="Not available" description="The /instances endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No containers" description={`Incus containers (e.g. ${ecosystem}) will appear here.`} />
            ),
          }}
        />
      </Card>

      <Modal
        title="Create Container"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Create"
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a container name' }]}>
            <Input placeholder="e.g. my-container" />
          </Form.Item>
          <Form.Item name="image" label="Image" initialValue="images:rockylinux/10">
            <Select
              placeholder="Image"
              options={[
                { value: 'images:rockylinux/10', label: 'Rocky Linux 10' },
                { value: 'images:ubuntu/24.04', label: 'Ubuntu 24.04' },
                { value: 'images:debian/12', label: 'Debian 12' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
