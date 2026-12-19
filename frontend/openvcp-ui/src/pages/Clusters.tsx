import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, EditOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { ComputeNodes } from '../components/ComputeNodes'

interface Cluster {
  id: string
  name: string
  description: string
  zone: string
  hosts: string[]
  status: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  degraded: 'warning',
  creating: 'processing',
  disabled: 'default',
  error: 'error',
}

export function Clusters() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Cluster | null>(null)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Cluster[]>({
    queryKey: ['clusters'],
    queryFn: async () => {
      const response = await api.get('/clusters')
      return (response.data?.data ?? []) as Cluster[]
    },
    refetchInterval: 15000,
  })

  const { data: hosts } = useQuery<string[]>({
    queryKey: ['host-options'],
    queryFn: async () => {
      const response = await api.get('/hosts')
      return ((response.data?.data ?? []) as any[]).map((h) => h.name)
    },
  })

  const { data: zones } = useQuery<string[]>({
    queryKey: ['zone-options'],
    queryFn: async () => {
      const response = await api.get('/zones')
      return ((response.data?.data ?? []) as any[]).map((z) => z.name)
    },
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['clusters'] })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/clusters/${editing.id}`, values) : api.post('/clusters', values),
    onSuccess: () => {
      message.success(editing ? 'Cluster updated' : 'Cluster created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Save failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/clusters/${id}`),
    onSuccess: () => {
      message.success('Cluster deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Delete failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (record: Cluster) => {
    setEditing(record)
    form.setFieldsValue({ name: record.name, description: record.description, zone: record.zone, hosts: record.hosts ?? [] })
    setModalOpen(true)
  }

  const columns: ColumnType<Cluster>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 120, render: (z?: string) => z || '—' },
    { title: 'Description', dataIndex: 'description', key: 'description', render: (d?: string) => d || '—' },
    {
      title: 'Hosts',
      dataIndex: 'hosts',
      key: 'hosts',
      width: 280,
      render: (hosts?: string[]) =>
        hosts && hosts.length ? hosts.map((h) => <Tag key={h}>{h}</Tag>) : <span style={{ color: '#999' }}>—</span>,
    },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete cluster?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Clusters"
        subtitle="Compute clusters grouping hosts into a shared management domain"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add Cluster</Button>
          </Space>
        }
      />
      {import.meta.env.VITE_NATIVE_CLUSTER === 'true' && <ComputeNodes />}
      <Card>
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /clusters endpoint returned an error." />
            ) : (
              <EmptyState title="No clusters" description="Compute clusters will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Cluster' : 'Add Cluster'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. cluster-prod" />
          </Form.Item>
          <Form.Item name="zone" label="Zone">
            <Select allowClear placeholder="Select zone" options={(zones ?? []).map((z) => ({ label: z, value: z }))} />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Cluster description" />
          </Form.Item>
          <Form.Item name="hosts" label="Hosts">
            <Select mode="multiple" allowClear placeholder="Select hosts" options={(hosts ?? []).map((h) => ({ label: h, value: h }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}