import { useState, useEffect } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, message } from 'antd'
import { PlusOutlined, ReloadOutlined, SettingOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { EmptyState } from '../../components/EmptyState'

const statusColors: Record<string, string> = {
  online: 'success',
  offline: 'error',
  degraded: 'warning',
  unknown: 'default',
}

export function ProtectionRepositories() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<any>(null)

  const { data, isLoading } = useQuery<any>({
    queryKey: ['backup-repositories'],
    queryFn: () => fetch('/api/v1/backup/repositories').then((r) => r.json()).then((d) => d?.data ?? []),
    refetchInterval: 30000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['backup-repositories'] })

  const [saveMutation] = useMutation({
    mutationFn: (values: any) =>
      editing ? fetch(`/api/v1/backup/repositories/${editing.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }) : fetch('/api/v1/backup/repositories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      }),
    onSuccess: () => {
      message.success(editing ? 'Repository updated' : 'Repository created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const form = useForm()

  const openEdit = (record: any) => { setEditing(record); form.setFieldsValue(record); setModalOpen(true) }

  const columns: ColumnType<any>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 120, render: (t: string) => <Tag color={t === 'LOCAL' ? 'blue' : t === 'NFS' ? 'cyan' : t === 'S3' ? 'orange' : t === 'S3_COMPATIBLE' ? 'orange' : 'purple'} || 'default'}>{t}</Tag> },
    { title: 'Endpoint', dataIndex: 'endpoint', key: 'endpoint', width: 180 },
    { title: 'Path/Bucket', dataIndex: 'path', key: 'path', width: 180, render: (v: string) => v || '—' },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    { title: 'Actions', dataIndex: 'id', key: 'actions', width: 200, render: (_, record: any) => (
      <Space>
        <Button size="small" type="link" onClick={() => setEditing(record)}>Edit</Button>
        <Button size="small" danger onClick={() => fetch(`/api/v1/backup/repositories/${record.id}`, { method: 'DELETE' }).then(() => { message.success('Repository deleted'); invalidate(); })}>Delete</Button>
      </Space>
    ),
  ]

  return (
    <div>
      <PageHeader title="Repositories" subtitle="Backup storage repositories (Local, NFS, S3, Ceph)" />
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

      <Modal
        title={editing ? 'Edit Repository' : 'Add Repository'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditing(null); form.resetFields() }}
        onOk={() => saveMutation.mutate(form.getFieldsValue())}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
        width={700}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Name required' }]}><Input placeholder="e.g. nfs-backup-01" /></Form.Item>
          <Form.Item name="type" label="Type" rules={[{ required: true }]} initialValue="LOCAL">
            <Select options={[
              { value: 'LOCAL', label: 'Local filesystem' },
              { value: 'NFS', label: 'NFS' },
              { value: 'S3', label: 'S3' },
              { value: 'S3_COMPATIBLE', label: 'S3 Compatible' },
              { value: 'CEPH', label: 'Ceph/Rados' },
            ]} />
          </Form.Item>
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