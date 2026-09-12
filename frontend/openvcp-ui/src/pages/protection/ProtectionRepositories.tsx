import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, message, Popconfirm, Switch } from 'antd'
import { PlusOutlined, ReloadOutlined, SettingOutlined, SyncOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../../services/api'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { Repository } from '../../services/backup'

const statusColors: Record<string, string> = {
  online: 'success',
  offline: 'error',
  degraded: 'warning',
  unknown: 'default',
}

const typeColors: Record<string, string> = {
  LOCAL: 'blue',
  NFS: 'cyan',
  S3: 'orange',
  S3_COMPATIBLE: 'orange',
  CEPH: 'purple',
}

export function ProtectionRepositories() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Repository | null>(null)
  const [form] = Form.useForm()

  const { data, isLoading } = useQuery<Repository[]>({
    queryKey: ['backup-repositories'],
    queryFn: () => api.get('/api/v1/backup/repositories').then(r => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['backup-repositories'] })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/api/v1/backup/repositories/${editing.id}`, values) : api.post('/api/v1/backup/repositories', values),
    onSuccess: () => {
      message.success(editing ? 'Repository updated' : 'Repository created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const testMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/backup/repositories/${id}/test`),
    onSuccess: () => { message.success('Test completed'); invalidate(); },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Test failed'),
  })

  const verifyMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/v1/backup/repositories/${id}/verify`),
    onSuccess: () => { message.success('Verification started'); invalidate(); },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Verify failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/api/v1/backup/repositories/${id}`),
    onSuccess: () => { message.success('Repository deleted'); invalidate(); },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const openEdit = (record: Repository) => { setEditing(record); form.setFieldsValue(record); setModalOpen(true); }

  const columns: ColumnType<Repository>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 120, render: (t: string) => <Tag color={typeColors[t] || 'default'}>{t}</Tag> },
    { title: 'Endpoint', dataIndex: 'endpoint', key: 'endpoint', width: 180 },
    { title: 'Path/Bucket', dataIndex: 'path', key: 'path', width: 180, render: (v: string) => v || (editing ? undefined : '—') },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    { title: 'Encryption', dataIndex: 'encryption', key: 'encryption', width: 90, render: (v: boolean) => v ? <CheckCircleOutlined style={{ color: 'var(--ovcp-success)' }} /> : <CloseCircleOutlined style={{ color: 'var(--ovcp-text-tertiary)' }} /> },
    { title: 'Compression', dataIndex: 'compression', key: 'compression', width: 100 },
    { title: 'Immutable', dataIndex: 'immutable', key: 'immutable', width: 80, render: (v: boolean) => v ? <Tag color="red">WORM</Tag> : '—' },
    {
      title: 'Actions',
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<SettingOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Button size="small" icon={<SyncOutlined />} loading={testMutation.isPending} onClick={() => testMutation.mutate(record.id)} disabled={testMutation.isPending}>Test</Button>
          <Button size="small" icon={<CheckCircleOutlined />} loading={verifyMutation.isPending} onClick={() => verifyMutation.mutate(record.id)} disabled={verifyMutation.isPending}>Verify</Button>
          <Popconfirm title="Delete repository?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Repositories" subtitle="Backup storage repositories (Local, NFS, S3, Ceph)" actions={
        <Space size={8}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => queryClient.invalidateQueries({ queryKey: ['backup-repositories'] })}>Refresh</Button>
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setEditing(null); setModalOpen(true); }}>Add Repository</Button>
        </Space>
      } />
      <Card>
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          size="small"
          locale={{ emptyText: <EmptyState title="No repositories" description="No backup repositories configured yet." /> }}
        />
      </Card>

      <Modal title={editing ? 'Edit Repository' : 'Add Repository'} open={modalOpen} onCancel={() => { setModalOpen(false); setEditing(null); form.resetFields(); }} onOk={() => form.submit()} confirmLoading={saveMutation.isPending} okText={editing ? 'Save' : 'Create'} width={700}>
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Name required' }]}><Input placeholder="e.g. nfs-backup-01" /></Form.Item>
          <Form.Item name="type" label="Type" rules={[{ required: true }]} initialValue="LOCAL"><Select options={[
            { value: 'LOCAL', label: 'Local filesystem' },
            { value: 'NFS', label: 'NFS' },
            { value: 'S3', label: 'S3' },
            { value: 'S3_COMPATIBLE', label: 'S3 Compatible' },
            { value: 'CEPH', label: 'Ceph/Rados' },
          ]} /></Form.Item>
          <Form.Item name="endpoint" label="Endpoint (S3/NFS)"><Input placeholder="e.g. 10.10.10.10 or s3.amazonaws.com" /></Form.Item>
          <Form.Item name="path" label="Path / Bucket"><Input placeholder="e.g. /backup or my-bucket/prefix" /></Form.Item>
          <Form.Item name="bucket" label="Bucket (S3)"><Input placeholder="bucket-name" /></Form.Item>
          <Form.Item name="region" label="Region (S3)"><Input placeholder="e.g. us-east-1" /></Form.Item>
          <Form.Item name="accessKey" label="Access Key"><Input placeholder="access key" /></Form.Item>
          <Form.Item name="secretKey" label="Secret Key"><Input.Password placeholder="secret key" /></Form.Item>
          <Form.Item name="prefix" label="Prefix"><Input placeholder="optional prefix" /></Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="encryption" label="Encryption" valuePropName="checked"><Switch /></Form.Item>
            <Form.Item name="immutable" label="Immutable (WORM)" valuePropName="checked"><Switch /></Form.Item>
          </Space>
          <Form.Item name="compression" label="Compression"><Select options={[{ value: 'ZSTD', label: 'ZSTD' }, { value: 'LZ4', label: 'LZ4' }, { value: 'NONE', label: 'None' }]} defaultValue="ZSTD" /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}