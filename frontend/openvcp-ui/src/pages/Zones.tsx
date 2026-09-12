import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, EditOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Zone {
  id: string
  name: string
  description: string
  datacenter: string
  clusters: string[]
}

export function Zones() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Zone | null>(null)
  const [form] = Form.useForm()

  const { data, isLoading, error } = useQuery<Zone[]>({
    queryKey: ['zones'],
    queryFn: async () => {
      const response = await api.get('/zones')
      return (response.data?.data ?? []) as Zone[]
    },
    refetchInterval: 15000,
  })

  const { data: datacenters } = useQuery<string[]>({
    queryKey: ['datacenter-options'],
    queryFn: async () => {
      const response = await api.get('/datacenters')
      return ((response.data?.data ?? []) as any[]).map((d) => d.name)
    },
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['zones'] })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/zones/${editing.id}`, values) : api.post('/zones', values),
    onSuccess: () => {
      message.success(editing ? 'Zone updated' : 'Zone created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Save failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/zones/${id}`),
    onSuccess: (resp: any) => {
      const msg = resp?.data?.message
      if (msg && msg.toLowerCase().includes('contains')) {
        message.warning(msg)
      } else {
        message.success('Zone deleted')
      }
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Delete failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (record: Zone) => {
    setEditing(record)
    form.setFieldsValue({ name: record.name, description: record.description, datacenter: record.datacenter })
    setModalOpen(true)
  }

  const columns: ColumnType<Zone>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 160 },
    { title: 'Datacenter', dataIndex: 'datacenter', key: 'datacenter', width: 160, render: (d?: string) => (d ? <Tag color="purple">{d}</Tag> : <span style={{ color: '#999' }}>—</span>) },
    { title: 'Description', dataIndex: 'description', key: 'description', render: (d?: string) => d || '—' },
    {
      title: 'Clusters',
      dataIndex: 'clusters',
      key: 'clusters',
      width: 300,
      render: (clusters?: string[]) =>
        clusters && clusters.length ? clusters.map((c) => <Tag key={c} color="blue">{c}</Tag>) : <span style={{ color: '#999' }}>—</span>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete zone?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Zones"
        subtitle="Zones are grouped under datacenters and contain clusters"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add Zone</Button>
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
              <EmptyState title="Not available" description="The /zones endpoint returned an error." />
            ) : (
              <EmptyState title="No zones" description="Availability zones will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Zone' : 'Add Zone'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
        width={520}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. zone-a" />
          </Form.Item>
          <Form.Item name="datacenter" label="Datacenter">
            <Select allowClear placeholder="Select parent datacenter" options={(datacenters ?? []).map((d) => ({ label: d, value: d }))} />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Zone description" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}