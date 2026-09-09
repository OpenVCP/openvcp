import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, InputNumber, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, HddOutlined, EditOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface StoragePool {
  id: string
  name: string
  driver: string
  type: string
  totalBytes: number
  usedBytes: number
  cluster?: string
  zone?: string
  description?: string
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
  const [volCreateOpen, setVolCreateOpen] = useState(false)
  const [editPool, setEditPool] = useState<StoragePool | null>(null)
  const [createForm] = Form.useForm()
  const [editForm] = Form.useForm()
  const [volForm] = Form.useForm()

  const { data, isLoading, error } = useQuery<StoragePool[]>({
    queryKey: ['storage-pools'],
    queryFn: async () => {
      const response = await api.get('/storage-pools')
      return (response.data?.data ?? []) as StoragePool[]
    },
    refetchInterval: 15000,
  })

  const { data: zones } = useQuery<string[]>({
    queryKey: ['zone-options'],
    queryFn: async () => {
      const response = await api.get('/zones')
      return ((response.data?.data ?? []) as any[]).map((z) => z.name)
    },
  })

  const { data: clusters } = useQuery<string[]>({
    queryKey: ['cluster-options'],
    queryFn: async () => {
      const response = await api.get('/clusters')
      return ((response.data?.data ?? []) as any[]).map((c) => c.name)
    },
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

  const createPool = useMutation({
    mutationFn: (values: any) => api.post('/storage-pools', values),
    onSuccess: () => {
      message.success('Storage pool created')
      setCreateOpen(false)
      createForm.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Create failed'),
  })

  const updatePool = useMutation({
    mutationFn: (values: any) => api.put(`/storage-pools/${editPool?.name}`, values),
    onSuccess: () => {
      message.success('Storage pool updated')
      setEditPool(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Update failed'),
  })

  const deletePool = useMutation({
    mutationFn: (name: string) => api.delete(`/storage-pools/${name}`),
    onSuccess: () => {
      message.success('Storage pool deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Delete failed'),
  })

  const createVolume = useMutation({
    mutationFn: (values: { name: string; size: number }) =>
      api.post(`/storage-pools/${volumesPool}/volumes`, { name: values.name, size: `${values.size}GiB` }),
    onSuccess: () => {
      message.success('Volume created')
      setVolCreateOpen(false)
      volForm.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Create failed'),
  })

  const deleteVolume = useMutation({
    mutationFn: (name: string) => api.delete(`/storage-pools/${volumesPool}/volumes/${name}`),
    onSuccess: () => {
      message.success('Volume deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Delete failed'),
  })

  const createDriver = Form.useWatch('driver', createForm)

  const openEdit = (record: StoragePool) => {
    setEditPool(record)
    editForm.setFieldsValue({ description: record.description, cluster: record.cluster, zone: record.zone })
  }

  const columns: ColumnType<StoragePool>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Driver', dataIndex: 'driver', key: 'driver', width: 100 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 110, render: (t: string) => <Tag color={t === 'distributed' ? 'blue' : 'green'}>{t}</Tag> },
    { title: 'Total', dataIndex: 'totalBytes', key: 'totalBytes', width: 130, render: (b: number) => b ? `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` : '—' },
    { title: 'Used', dataIndex: 'usedBytes', key: 'usedBytes', width: 130, render: (b: number) => b ? `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` : '—' },
    { title: 'Cluster', dataIndex: 'cluster', key: 'cluster', width: 110, render: (c?: string) => c || '—' },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 110, render: (z?: string) => z || '—' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space size={4}>
          <Button size="small" icon={<HddOutlined />} onClick={() => setVolumesPool(record.name)}>Volumes</Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete storage pool?" onConfirm={() => deletePool.mutate(record.name)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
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
        subtitle="Storage pools and volumes (dir/ZFS local, NFS/CEPH distributed)"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => { setEditPool(null); createForm.resetFields(); setCreateOpen(true) }}>Create Pool</Button>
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
              <EmptyState title="Not available" description="The /storage-pools endpoint returned an error." />
            ) : (
              <EmptyState title="No storage pools" description="Storage pools (e.g. openvcp-nfs) will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Create Storage Pool"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={createPool.isPending}
        okText="Create"
        width={560}
      >
        <Form form={createForm} layout="vertical" onFinish={(values) => createPool.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a pool name' }]}>
            <Input placeholder="e.g. openvcp-zfs" />
          </Form.Item>
          <Form.Item name="driver" label="Driver" initialValue="dir">
            <Select
              options={[
                { label: 'dir (local)', value: 'dir' },
                { label: 'ZFS (local)', value: 'zfs' },
                { label: 'CEPH (distributed)', value: 'ceph' },
                { label: 'NFS (distributed)', value: 'nfs' },
              ]}
            />
          </Form.Item>
          {(createDriver === 'nfs') && (
            <Space size={12} style={{ display: 'flex' }}>
              <Form.Item name="nfsServer" label="NFS server" rules={[{ required: true, message: 'NFS server is required' }]} style={{ flex: 1 }}>
                <Input placeholder="e.g. 10.124.0.18" />
              </Form.Item>
              <Form.Item name="nfsShare" label="Share" rules={[{ required: true, message: 'Share is required' }]} style={{ flex: 1 }}>
                <Input placeholder="e.g. /exports/data" />
              </Form.Item>
            </Space>
          )}
          {(createDriver === 'dir' || createDriver === 'zfs' || createDriver === 'ceph') && (
            <Form.Item name="source" label={createDriver === 'zfs' ? 'ZFS source (optional)' : 'Source path (optional)'}>
              <Input placeholder={createDriver === 'ceph' ? 'e.g. pool=ceph-name' : '/var/lib/openvcp/storage-pools'} />
            </Form.Item>
          )}
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="cluster" label="Cluster" style={{ flex: 1 }}>
              <Select allowClear placeholder="Associate with cluster" options={(clusters ?? []).map((c) => ({ label: c, value: c }))} />
            </Form.Item>
            <Form.Item name="zone" label="Zone" style={{ flex: 1 }}>
              <Select allowClear placeholder="Associate with zone" options={(zones ?? []).map((z) => ({ label: z, value: z }))} />
            </Form.Item>
          </Space>
          <Form.Item name="description" label="Description">
            <Input placeholder="Pool description" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Edit Pool — ${editPool?.name ?? ''}`}
        open={!!editPool}
        onCancel={() => setEditPool(null)}
        onOk={() => editForm.submit()}
        confirmLoading={updatePool.isPending}
        okText="Save"
        width={480}
      >
        <Form form={editForm} layout="vertical" onFinish={(values) => updatePool.mutate(values)}>
          <Form.Item name="description" label="Description">
            <Input placeholder="Pool description" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="cluster" label="Cluster" style={{ flex: 1 }}>
              <Select allowClear placeholder="Associate with cluster" options={(clusters ?? []).map((c) => ({ label: c, value: c }))} />
            </Form.Item>
            <Form.Item name="zone" label="Zone" style={{ flex: 1 }}>
              <Select allowClear placeholder="Associate with zone" options={(zones ?? []).map((z) => ({ label: z, value: z }))} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={`Volumes — ${volumesPool ?? ''}`}
        open={!!volumesPool}
        onCancel={() => setVolumesPool(null)}
        footer={null}
        width={720}
      >
        <div style={{ marginBottom: 12 }}>
          <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => { volForm.resetFields(); setVolCreateOpen(true) }}>Create Volume</Button>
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
        open={volCreateOpen}
        onCancel={() => setVolCreateOpen(false)}
        onOk={() => volForm.submit()}
        confirmLoading={createVolume.isPending}
        okText="Create"
      >
        <Form form={volForm} layout="vertical" onFinish={(values) => createVolume.mutate(values)}>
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