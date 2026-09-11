import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Datacenter {
  id: string
  name: string
  description: string
  location: string
  contactEmail: string
  status: string
  createdAt: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  inactive: 'default',
  maintenance: 'warning',
  error: 'error',
}

export function Datacenters() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Datacenter | null>(null)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Datacenter[]>({
    queryKey: ['datacenters'],
    queryFn: async () => {
      const response = await api.get('/datacenters')
      return (response.data?.data ?? []) as Datacenter[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['datacenters'] })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/datacenters/${editing.id}`, values) : api.post('/datacenters', values),
    onSuccess: () => {
      message.success(editing ? 'Datacenter updated' : 'Datacenter created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/datacenters/${id}`),
    onSuccess: () => {
      message.success('Datacenter deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (record: Datacenter) => {
    setEditing(record)
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      location: record.location,
      contactEmail: record.contactEmail,
      status: record.status,
    })
    setModalOpen(true)
  }

  const columns: ColumnType<Datacenter>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Location', dataIndex: 'location', key: 'location', width: 150 },
    { title: 'Contact Email', dataIndex: 'contactEmail', key: 'contactEmail', width: 200 },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<SettingOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete Datacenter?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Datacenters"
        subtitle="Physical datacenter locations and infrastructure sites"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add Datacenter</Button>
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
          size="small"
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /datacenters endpoint returned an error." />
            ) : (
              <EmptyState title="No datacenters" description="No datacenters have been registered yet." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Datacenter' : 'Add Datacenter'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. dc-prod-01" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Description" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="location" label="Location" style={{ flex: 1 }}>
              <Input placeholder="e.g. New York, US" />
            </Form.Item>
            <Form.Item name="contactEmail" label="Contact Email" style={{ flex: 1 }}>
              <Input placeholder="e.g. ops@example.com" />
            </Form.Item>
          </Space>
          <Form.Item name="status" label="Status" initialValue="active">
            <Select options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'maintenance', label: 'Maintenance' },
            ]} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}