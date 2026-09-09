import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, InputNumber, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, EditOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Vdc {
  id: string
  name: string
  description: string
  tenant: string
  datacenter: string
  cluster: string
  cpuCores: number
  memoryBytes: number
  storageBytes: number
  status: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  degraded: 'warning',
  suspended: 'default',
  error: 'error',
}

export function Vdcs() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Vdc | null>(null)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Vdc[]>({
    queryKey: ['vdcs'],
    queryFn: async () => {
      const response = await api.get('/vdcs')
      return (response.data?.data ?? []) as Vdc[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['vdcs'] })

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

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/vdcs/${editing.id}`, values) : api.post('/vdcs', values),
    onSuccess: () => {
      message.success(editing ? 'VDC updated' : 'VDC created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/vdcs/${id}`),
    onSuccess: () => {
      message.success('VDC deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (record: Vdc) => {
    setEditing(record)
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      tenant: record.tenant,
      datacenter: record.datacenter,
      cluster: record.cluster,
      cpuCores: record.cpuCores,
      memoryBytes: record.memoryBytes ? Math.round(record.memoryBytes / 1024 / 1024 / 1024) : undefined,
      storageBytes: record.storageBytes ? Math.round(record.storageBytes / 1024 / 1024 / 1024) : undefined,
    })
    setModalOpen(true)
  }

  const columns: ColumnType<Vdc>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150 },
    { title: 'Datacenter', dataIndex: 'datacenter', key: 'datacenter', width: 130 },
    { title: 'Cluster', dataIndex: 'cluster', key: 'cluster', width: 120 },
    { title: 'Tenant', dataIndex: 'tenant', key: 'tenant', width: 130 },
    { title: 'CPU', dataIndex: 'cpuCores', key: 'cpuCores', width: 80, render: (c: number) => `${c} cores` },
    { title: 'Memory', dataIndex: 'memoryBytes', key: 'memoryBytes', width: 100, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
    { title: 'Storage', dataIndex: 'storageBytes', key: 'storageBytes', width: 100, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete VDC?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Virtual Data Centers"
        subtitle="Resource pools and quotas per tenant"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add VDC</Button>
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
              <EmptyState title="Not available" description="The /vdcs endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No VDCs" description="Virtual Data Centers will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit VDC' : 'Add VDC'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate({
          ...values,
          memoryBytes: values.memoryBytes ? values.memoryBytes * 1024 * 1024 * 1024 : 0,
          storageBytes: values.storageBytes ? values.storageBytes * 1024 * 1024 * 1024 : 0,
        })}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. vdc-prod" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Description" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="datacenter" label="Datacenter" style={{ flex: 1 }}>
              <Select allowClear showSearch placeholder="Select zone" options={(zones ?? []).map((z) => ({ label: z, value: z }))} />
            </Form.Item>
            <Form.Item name="cluster" label="Cluster" style={{ flex: 1 }}>
              <Select allowClear showSearch placeholder="Select cluster" options={(clusters ?? []).map((c) => ({ label: c, value: c }))} />
            </Form.Item>
            <Form.Item name="tenant" label="Tenant" style={{ flex: 1 }}>
              <Input placeholder="e.g. tenant-a" />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="cpuCores" label="CPU cores" style={{ flex: 1 }}>
              <InputNumber min={0} placeholder="4" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="memoryBytes" label="Memory (GiB)" style={{ flex: 1 }}>
              <InputNumber min={0} placeholder="16" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="storageBytes" label="Storage (GiB)" style={{ flex: 1 }}>
              <InputNumber min={0} placeholder="100" style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  )
}
