import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Organization {
  id: string
  name: string
  description: string
  externalId: string
  status: string
  vdcId: string
  vdcName: string
  createdAt: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  inactive: 'default',
  disabled: 'default',
}

export function Organizations() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Organization | null>(null)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Organization[]>({
    queryKey: ['tenants'],
    queryFn: async () => {
      const response = await api.get('/tenants')
      return (response.data?.data ?? []) as Organization[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['tenants'] })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/tenants/${editing.id}`, values) : api.post('/tenants', values),
    onSuccess: () => {
      message.success(editing ? 'Organization updated' : 'Organization created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/tenants/${id}`),
    onSuccess: () => {
      message.success('Organization deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (record: Organization) => {
    setEditing(record)
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      externalId: record.externalId,
    })
    setModalOpen(true)
  }

  const columns: ColumnType<Organization>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Description', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: 'External ID', dataIndex: 'externalId', key: 'externalId', width: 160 },
    { title: 'VDC', dataIndex: 'vdcName', key: 'vdcName', width: 180, render: (v: string) => v || <span style={{ color: '#999' }}>None</span> },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<SettingOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete Organization?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Organizations"
        subtitle="Multi-tenant organization and VDC mapping"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add Organization</Button>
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
              <EmptyState title="Not available" description="The /tenants endpoint returned an error." />
            ) : (
              <EmptyState title="No organizations" description="No organizations have been created yet." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Organization' : 'Add Organization'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. ACME Corp" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Description" />
          </Form.Item>
          <Form.Item name="externalId" label="External ID">
            <Input placeholder="e.g. tenant-001" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}