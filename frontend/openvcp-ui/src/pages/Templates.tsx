import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, Upload, message, Popconfirm, Alert } from 'antd'
import { PlusOutlined, ReloadOutlined, DownloadOutlined, DeleteOutlined, LinkOutlined, InboxOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Template {
  id: string
  fingerprint: string
  name: string
  alias: string
  type: string
  os: string
  release: string
  variant: string
  architecture: string
  size: number
  description: string
  autoUpdate: boolean
  uploadedAt: string
  createdAt: string
  lastUsedAt: string
  public: boolean
}

function fmtSize(bytes: number): string {
  if (!bytes) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v >= 100 || i === 0 ? v.toFixed(0) : v.toFixed(1)} ${units[i]}`
}

function fmtDate(raw?: string): string {
  if (!raw || raw === '0001-01-01T00:00:00Z' || raw.startsWith('0001')) return '—'
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? raw : d.toLocaleString()
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function Templates() {
  const queryClient = useQueryClient()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [aliasTarget, setAliasTarget] = useState<Template | null>(null)
  const [uploadForm] = Form.useForm()
  const [aliasForm] = Form.useForm()

  const { data, isLoading, error } = useQuery<Template[]>({
    queryKey: ['templates'],
    queryFn: async () => {
      const response = await api.get('/templates')
      return (response.data?.data ?? []) as Template[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['templates'] })

  const uploadMutation = useMutation({
    mutationFn: async (values: any) => {
      const file = values.file?.fileList?.[0]?.originFileObj ?? values.file?.file
      if (!file) {
        throw new Error('Choose a template file')
      }
      const fd = new FormData()
      fd.append('file', file)
      if (values.name) fd.append('name', values.name)
      if (values.os) fd.append('os', values.os)
      if (values.release) fd.append('release', values.release)
      if (values.variant) fd.append('variant', values.variant)
      if (values.description) fd.append('description', values.description)
      const response = await api.post('/templates/upload', fd)
      return response.data
    },
    onSuccess: (data: any) => {
      message.success(`Template "${data?.name ?? 'file'}" uploaded (${(data?.fingerprint ?? '').slice(0, 12)})`)
      setUploadOpen(false)
      uploadForm.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Upload failed'),
  })

  const downloadMutation = useMutation({
    mutationFn: async (row: Template) => {
      const response = await api.get(`/templates/${row.fingerprint}/download`, { responseType: 'blob' })
      const fileName = response.headers['content-disposition']
        ?.match(/filename\*=UTF-8''([^;]+)/)?.[1]?.replace(/%20/g, ' ')
        || `${row.name}.tar.gz`
      downloadBlob(response.data, fileName)
    },
    onSuccess: () => message.success('Template download started'),
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Download failed'),
  })

  const aliasMutation = useMutation({
    mutationFn: (values: any) => api.post(`/templates/${aliasTarget!.fingerprint}/aliases`, { name: values.name }),
    onSuccess: () => {
      message.success(`Alias "${aliasForm.getFieldValue('name')}" created`)
      setAliasTarget(null)
      aliasForm.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Alias creation failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (fp: string) => api.delete(`/templates/${fp}`),
    onSuccess: () => {
      message.success('Template deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<Template>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 220, render: (n: string, r) => <span><b>{n}</b>{r.alias && r.alias !== n ? <div style={{ fontSize: 11, color: '#888' }}>alias: {r.alias}</div> : null}</span> },
    { title: 'OS', dataIndex: 'os', key: 'os', width: 110, render: (v: string) => v || '—' },
    { title: 'Release', dataIndex: 'release', key: 'release', width: 90, render: (v: string) => v || '—' },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 80, render: (t: string) => t === 'virtual-machine' ? <Tag color="purple">VM</Tag> : <Tag color="green">LXC</Tag> },
    { title: 'Arch', dataIndex: 'architecture', key: 'architecture', width: 80, render: (v: string) => v || '—' },
    { title: 'Size', dataIndex: 'size', key: 'size', width: 90, render: fmtSize },
    { title: 'Auto-update', dataIndex: 'autoUpdate', key: 'autoUpdate', width: 110, render: (v: boolean) => (v ? <Tag color="blue">automatic</Tag> : <Tag>manual</Tag>) },
    { title: 'Uploaded', dataIndex: 'uploadedAt', key: 'uploadedAt', width: 160, render: (v: string) => fmtDate(v) },
    {
      title: 'Actions',
      key: 'actions',
      width: 190,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<DownloadOutlined />} loading={downloadMutation.isPending} onClick={() => downloadMutation.mutate(record)}>Download</Button>
          <Button size="small" type="link" icon={<LinkOutlined />} onClick={() => { setAliasTarget(record); aliasForm.resetFields() }}>Alias</Button>
          <Popconfirm title={`Delete template ${record.name}?`} description="Instances already running from it are unaffected." onConfirm={() => deleteMutation.mutate(record.fingerprint)}>
            <Button size="small" type="default" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Templates"
        subtitle="Reusable instance templates — import from a file or export for reuse"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => { uploadForm.resetFields(); setUploadOpen(true) }}>
              Upload Template
            </Button>
          </Space>
        }
      />
      <Card>
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="fingerprint"
          size="small"
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /templates endpoint returned an error." />
            ) : (
              <EmptyState title="No templates" description="Upload a template archive to get started." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Upload Template"
        open={uploadOpen}
        onCancel={() => setUploadOpen(false)}
        onOk={() => uploadForm.submit()}
        confirmLoading={uploadMutation.isPending}
        okText="Upload"
        width={560}
      >
        <Alert
          type="info"
          showIcon
          message="Supported formats"
          description="Unified image archives (.tar.xz, .tar.gz, .qcow2, .squashfs) as produced by 'lxc image export'. The file is imported into the local Incus store and can then be used to provision instances."
          style={{ marginBottom: 16 }}
        />
        <Form form={uploadForm} layout="vertical" onFinish={(values) => uploadMutation.mutate(values)}>
          <Form.Item name="file" label="Template file" rules={[{ required: true, message: 'Choose a template archive' }]} valuePropName="content">
            <Upload.Dragger
              beforeUpload={() => false}
              maxCount={1}
              accept=".tar,.tar.gz,.tar.xz,.tgz,.qcow2,.squashfs,.iso"
            >
              <p className="ant-upload-drag-icon"><InboxOutlined /></p>
              <p className="ant-upload-text">Click or drag a template archive here</p>
              <p className="ant-upload-hint">Unified images only (single file with embedded metadata)</p>
            </Upload.Dragger>
          </Form.Item>
          <Form.Item name="name" label="Template name (alias)" tooltip="Optional; defaults to the file name">
            <Input placeholder="e.g. rockylinux/10" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="os" label="OS" style={{ flex: 1 }}>
              <Input placeholder="e.g. Rocky Linux" />
            </Form.Item>
            <Form.Item name="release" label="Release" style={{ flex: 1 }}>
              <Input placeholder="e.g. 10" />
            </Form.Item>
            <Form.Item name="variant" label="Variant" style={{ flex: 1 }}>
              <Select allowClear placeholder="e.g. default" options={['default', 'minimal', 'cloud', 'nvidia'].map((v) => ({ value: v, label: v }))} />
            </Form.Item>
          </Space>
          <Form.Item name="description" label="Description">
            <Input placeholder="What is this template for?" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Create Alias — ${aliasTarget?.name ?? ''}`}
        open={!!aliasTarget}
        onCancel={() => setAliasTarget(null)}
        onOk={() => aliasForm.submit()}
        confirmLoading={aliasMutation.isPending}
        okText="Create Alias"
        width={420}
      >
        <Form form={aliasForm} layout="vertical" onFinish={(values) => aliasMutation.mutate(values)}>
          <Form.Item name="name" label="Alias" rules={[{ required: true, message: 'Enter an alias' }]}>
            <Input placeholder="e.g. myapp/1.2" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}