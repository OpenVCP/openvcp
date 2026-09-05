import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Dropdown, Modal, Form, Input, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, MoreOutlined, ReloadOutlined, CameraOutlined } from '@ant-design/icons'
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

interface Snapshot {
  id: string
  name: string
  description: string
  createdAt: string
  expiresAt: string
  stateful: boolean
  status: string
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

function expiresFromRetention(retentionDays: number): string | undefined {
  if (retentionDays <= 0) return undefined
  const date = new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000)
  return date.toISOString()
}

export function Containers() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [snapshotOpen, setSnapshotOpen] = useState(false)
  const [snapshotTarget, setSnapshotTarget] = useState<string | null>(null)
  const [snapshotsTarget, setSnapshotsTarget] = useState<string | null>(null)
  const [form] = Form.useForm()
  const [snapForm] = Form.useForm()

  const { data, isLoading, error } = useQuery<Container[]>({
    queryKey: ['containers'],
    queryFn: async () => {
      const response = await api.get('/instances?type=container')
      return (response.data?.data ?? []) as Container[]
    },
    refetchInterval: 15000,
  })

  const { data: snapshots, isLoading: snapsLoading } = useQuery<Snapshot[]>({
    queryKey: ['snapshots', snapshotsTarget],
    queryFn: async () => {
      const response = await api.get(`/instances/${snapshotsTarget}/snapshots`)
      return (response.data?.data ?? []) as Snapshot[]
    },
    enabled: !!snapshotsTarget,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['containers'] })
    if (snapshotsTarget) queryClient.invalidateQueries({ queryKey: ['snapshots', snapshotsTarget] })
  }

  const lifecycleMutation = useMutation({
    mutationFn: ({ name, op }: { name: string; op: string }) => api.post(`/instances/${name}/${op}`),
    onSuccess: () => {
      message.success('Operation completed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Operation failed'),
  })

  const createMutation = useMutation({
    mutationFn: (values: { name: string; image: string }) => api.post('/instances', { ...values, type: 'container' }),
    onSuccess: () => {
      message.success('Container creation started')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const snapshotMutation = useMutation({
    mutationFn: (values: { name: string; retentionDays: number }) =>
      api.post(`/instances/${snapshotTarget}/snapshots`, {
        name: values.name,
        description: 'Manual snapshot',
        expires_at: expiresFromRetention(values.retentionDays),
      }),
    onSuccess: () => {
      message.success('Snapshot created')
      setSnapshotOpen(false)
      snapForm.resetFields()
      if (snapshotsTarget) queryClient.invalidateQueries({ queryKey: ['snapshots', snapshotsTarget] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Snapshot failed'),
  })

  const snapshotAction = useMutation({
    mutationFn: ({ op, snap }: { op: string; snap: string }) =>
      op === 'restore'
        ? api.post(`/instances/${snapshotsTarget}/snapshots/${snap}/restore`)
        : api.delete(`/instances/${snapshotsTarget}/snapshots/${snap}`),
    onSuccess: () => {
      message.success('Snapshot operation completed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Operation failed'),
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
          { key: 'snapshot', label: 'Snapshot', icon: <CameraOutlined /> },
          { key: 'manage', label: 'Manage Snapshots' },
          { type: 'divider' as const },
          { key: 'delete', label: 'Delete', danger: true },
        ]
        return (
          <Dropdown
            menu={{
              items: menuItems,
              onClick: ({ key }) => {
                if (key === 'snapshot') {
                  setSnapshotTarget(record.name)
                  setSnapshotOpen(true)
                } else if (key === 'manage') {
                  setSnapshotsTarget(record.name)
                } else {
                  lifecycleMutation.mutate({ name: record.name, op: key })
                }
              },
            }}
          >
            <Button size="small" icon={<MoreOutlined />}>Actions</Button>
          </Dropdown>
        )
      },
    },
  ]

  const snapshotColumns: ColumnType<Snapshot>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Description', dataIndex: 'description', key: 'description', width: 180 },
    { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', width: 180 },
    { title: 'Expires', dataIndex: 'expiresAt', key: 'expiresAt', width: 180, render: (v: string) => v || 'Forever' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color="processing">{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 160,
      render: (_, record) => (
        <Space size={4}>
          <Button size="small" type="link" onClick={() => snapshotAction.mutate({ op: 'restore', snap: record.name })}>Restore</Button>
          <Popconfirm title="Delete snapshot?" onConfirm={() => snapshotAction.mutate({ op: 'delete', snap: record.name })}>
            <Button size="small" type="link" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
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

      <Modal
        title={`Snapshot ${snapshotTarget ?? ''}`}
        open={snapshotOpen}
        onCancel={() => setSnapshotOpen(false)}
        onOk={() => snapForm.submit()}
        confirmLoading={snapshotMutation.isPending}
        okText="Create Snapshot"
      >
        <Form form={snapForm} layout="vertical" onFinish={(values) => snapshotMutation.mutate(values)}>
          <Form.Item name="name" label="Snapshot name" rules={[{ required: true, message: 'Enter a snapshot name' }]}>
            <Input placeholder="e.g. snap-2026-09-05" />
          </Form.Item>
          <Form.Item name="retentionDays" label="Keep alive for" initialValue={7}>
            <Select
              placeholder="Retention"
              options={[
                { value: 0, label: 'Forever' },
                { value: 1, label: '1 day' },
                { value: 3, label: '3 days' },
                { value: 7, label: '7 days' },
                { value: 30, label: '30 days' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Snapshots — ${snapshotsTarget ?? ''}`}
        open={!!snapshotsTarget}
        onCancel={() => setSnapshotsTarget(null)}
        footer={null}
        width={720}
      >
        <Table
          columns={snapshotColumns}
          dataSource={snapshots ?? []}
          loading={snapsLoading}
          rowKey="id"
          pagination={false}
          size="small"
          locale={{ emptyText: <EmptyState title="No snapshots" description="Create a snapshot to protect this container." /> }}
        />
      </Modal>
    </div>
  )
}
