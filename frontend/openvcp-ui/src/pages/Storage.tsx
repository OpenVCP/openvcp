import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, InputNumber, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, HddOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface StoragePool {
  id: string
  name: string
  driver: string
  totalBytes: number
  usedBytes: number
  status: string
}

interface Volume {
  id: string
  name: string
  pool: string
  type: string
  size: string
  usedBy: number
}

const statusColors: Record<string, string> = {
  created: 'success',
  available: 'success',
  degraded: 'warning',
  error: 'error',
}

export function Storage() {
  const queryClient = useQueryClient()
  const [volumesPool, setVolumesPool] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<StoragePool[]>({
    queryKey: ['storage-pools'],
    queryFn: async () => {
      const response = await api.get('/storage-pools')
      return (response.data?.data ?? []) as StoragePool[]
    },
    refetchInterval: 15000,
  })

  const { data: volumes, isLoading: volLoading } = useQuery<Volume[]>({
    queryKey: ['volumes', volumesPool],
    queryFn: async () => {
      const response = await api.get(`/storage-pools/${volumesPool}/volumes`)
      return (response.data?.data ?? []) as Volume[]
    },
    enabled: !!volumesPool,
    refetchInterval: volumesPool ? 10000 : false,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['storage-pools'] })
    if (volumesPool) queryClient.invalidateQueries({ queryKey: ['volumes', volumesPool] })
  }

  const createVolume = useMutation({
    mutationFn: (values: { name: string; size: number }) =>
      api.post(`/storage-pools/${volumesPool}/volumes`, { name: values.name, size: `${values.size}GiB` }),
    onSuccess: () => {
      message.success('Volume created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteVolume = useMutation({
    mutationFn: (name: string) => api.delete(`/storage-pools/${volumesPool}/volumes/${name}`),
    onSuccess: () => {
      message.success('Volume deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<StoragePool>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Driver', dataIndex: 'driver', key: 'driver', width: 120 },
    { title: 'Total', dataIndex: 'totalBytes', key: 'totalBytes', width: 140, render: (b: number) => b ? `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` : '—' },
    { title: 'Used', dataIndex: 'usedBytes', key: 'usedBytes', width: 140, render: (b: number) => b ? `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` : '—' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 160,
      render: (_, record) => (
        <Space>
          <Button size="small" icon={<HddOutlined />} onClick={() => setVolumesPool(record.name)}>Volumes</Button>
        </Space>
      ),
    },
  ]

  const volumeColumns: ColumnType<Volume>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 220 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 120 },
    { title: 'Size', dataIndex: 'size', key: 'size', width: 140 },
    { title: 'Used By', dataIndex: 'usedBy', key: 'usedBy', width: 100 },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Popconfirm title="Delete volume?" onConfirm={() => deleteVolume.mutate(record.name)}>
          <Button size="small" type="default" danger>Delete</Button>
        </Popconfirm>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Storage"
        subtitle="Storage pools and volumes"
        actions={<Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>}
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
              <EmptyState title="Not available" description="The /storage-pools endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No storage pools" description="Storage pools (e.g. openvcp-nfs) will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title={`Volumes — ${volumesPool ?? ''}`}
        open={!!volumesPool}
        onCancel={() => setVolumesPool(null)}
        footer={null}
        width={720}
      >
        <div style={{ marginBottom: 12 }}>
          <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>Create Volume</Button>
        </div>
        <Table
          columns={volumeColumns}
          dataSource={volumes ?? []}
          loading={volLoading}
          rowKey="id"
          pagination={false}
          size="small"
          locale={{ emptyText: <EmptyState title="No volumes" description="Create a volume in this pool." /> }}
        />
      </Modal>

      <Modal
        title="Create Volume"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createVolume.isPending}
        okText="Create"
      >
        <Form form={form} layout="vertical" onFinish={(values) => createVolume.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a volume name' }]}>
            <Input placeholder="e.g. data-vol" />
          </Form.Item>
          <Form.Item name="size" label="Size (GiB)" initialValue={10}>
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
