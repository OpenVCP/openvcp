import { Card, Table, Tag, Button, Space, Modal, Form, Input, message, Tooltip } from 'antd'
import { ReloadOutlined, CopyOutlined, EditOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { useState } from 'react'
import { PageHeader } from '../components/PageHeader'
import { api } from '../services/api'
import { formatBytes } from '../services/backup'
import { EmptyState } from '../components/EmptyState'

interface Workload {
  id: string
  name: string
  status: string
  type: string
  cpu?: number
  memory?: number
  host?: string
  ip?: string
}

export function Migrations() {
  const queryClient = useQueryClient()
  const [cloneOf, setCloneOf] = useState<Workload | null>(null)
  const [renameOf, setRenameOf] = useState<Workload | null>(null)
  const [cloneForm] = Form.useForm()
  const [renameForm] = Form.useForm()

  const { data, isLoading } = useQuery<Workload[]>({
    queryKey: ['instances'],
    queryFn: () => api.get('/instances').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['instances'] })

  const cloneMutation = useMutation({
    mutationFn: ({ name, newName }: { name: string; newName: string }) =>
      api.post(`/instances/${name}/clone`, { new_name: newName }),
    onSuccess: () => {
      message.success('Clone started')
      setCloneOf(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Clone failed'),
  })

  const renameMutation = useMutation({
    mutationFn: ({ name, newName }: { name: string; newName: string }) =>
      api.post(`/instances/${name}/rename`, { new_name: newName }),
    onSuccess: () => {
      message.success('Instance renamed')
      setRenameOf(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Rename failed'),
  })

  const columns: ColumnType<Workload>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 150,
      render: (t: string) => <Tag color={t === 'virtual-machine' ? 'purple' : 'cyan'}>{t === 'virtual-machine' ? 'Virtual Machine' : 'Container'}</Tag>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (s: string) => <Tag color={s === 'Running' ? 'success' : 'default'}>{s}</Tag>,
    },
    { title: 'Host', dataIndex: 'host', key: 'host', width: 150, render: (v?: string) => v || '—' },
    { title: 'IP', dataIndex: 'ip', key: 'ip', width: 140, render: (v?: string) => <span className="mono">{v || '—'}</span> },
    {
      title: 'Resources',
      key: 'resources',
      width: 140,
      render: (_, r) => (
        <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
          {r.cpu != null ? `${r.cpu} vCPU` : '—'}{' · '}
          {r.memory != null ? formatBytes(r.memory) : '—'}
        </span>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 200,
      render: (_, r) => (
        <Space>
          <Tooltip title="Clone to a copy (migration to a new instance)">
            <Button size="small" icon={<CopyOutlined />} onClick={() => { setCloneOf(r); cloneForm.setFieldsValue({ newName: `${r.name}-copy` }) }}>
              Clone
            </Button>
          </Tooltip>
          <Tooltip title="Rename this instance">
            <Button size="small" icon={<EditOutlined />} onClick={() => { setRenameOf(r); renameForm.setFieldsValue({ newName: r.name }) }}>
              Rename
            </Button>
          </Tooltip>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Migrations"
        subtitle="Instance copy & rename utilities (clone to a new instance or rename in place)"
        actions={
          <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
        }
      />
      <Card size="small">
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 15 }}
          locale={{
            emptyText: (
              <EmptyState
                title="No instances"
                description="Instances running on the platform will appear here so they can be cloned (migrated to a new instance) or renamed."
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={`Clone — ${cloneOf?.name ?? ''}`}
        open={!!cloneOf}
        onCancel={() => setCloneOf(null)}
        onOk={() => cloneForm.submit()}
        confirmLoading={cloneMutation.isPending}
        okText="Clone"
        width={460}
        destroyOnClose
      >
        <Form form={cloneForm} layout="vertical" onFinish={(values) => cloneMutation.mutate({ name: cloneOf!.name, newName: values.newName as string })}>
          <Form.Item name="newName" label="New instance name" rules={[{ required: true, message: 'Enter a name for the clone' }]}>
            <Input placeholder="app-copy" />
          </Form.Item>
          <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
            Creates a full copy of <span className="mono">{cloneOf?.name}</span>. The copy can then be promoted, tested or migrated elsewhere.
          </div>
        </Form>
      </Modal>

      <Modal
        title={`Rename — ${renameOf?.name ?? ''}`}
        open={!!renameOf}
        onCancel={() => setRenameOf(null)}
        onOk={() => renameForm.submit()}
        confirmLoading={renameMutation.isPending}
        okText="Rename"
        width={460}
        destroyOnClose
      >
        <Form form={renameForm} layout="vertical" onFinish={(values) => renameMutation.mutate({ name: renameOf!.name, newName: values.newName as string })}>
          <Form.Item name="newName" label="New name" rules={[{ required: true, message: 'Enter the new instance name' }]}>
            <Input placeholder="app-v2" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}