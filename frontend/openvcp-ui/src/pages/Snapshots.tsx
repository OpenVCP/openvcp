import { useMemo, useState } from 'react'
import { Card, Table, Tag, Button, Space, Select, Modal, Form, Input, InputNumber, message, Popconfirm, Empty } from 'antd'
import { PlusOutlined, ReloadOutlined, PlayCircleOutlined, DeleteOutlined, ClockCircleOutlined, FolderOpenOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Instance {
  id: string
  name: string
  status: string
  type: string
  ip: string
}

interface Snap {
  id: string
  name: string
  description: string
  createdAt: string
  expiresAt: string
  stateful: boolean
  status: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  missing: 'error',
  restoring: 'processing',
  stopped: 'default',
}

function fmtDate(raw?: string): string {
  if (!raw || raw === '0001-01-01T00:00:00Z' || raw.startsWith('0001')) return '—'
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? raw : d.toLocaleString()
}

export function Snapshots() {
  const queryClient = useQueryClient()
  const [selected, setSelected] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data: instances, isLoading } = useQuery<Instance[]>({
    queryKey: ['snapshots-instances'],
    queryFn: async () => {
      const response = await api.get('/instances')
      return (response.data?.data ?? []) as Instance[]
    },
    refetchInterval: 30000,
  })

  const effective = selected ?? instances?.[0]?.name ?? null

  const { data: snapshots, isLoading: snapsLoading } = useQuery<Snap[]>({
    queryKey: ['snapshots', effective],
    queryFn: async () => {
      const response = await api.get(`/instances/${effective}/snapshots`)
      return (response.data?.data ?? []) as Snap[]
    },
    enabled: !!effective,
    refetchInterval: effective ? 10000 : false,
  })

  const instance = useMemo(() => (instances ?? []).find((i) => i.name === effective) ?? null, [instances, effective])

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['snapshots'] })
    queryClient.invalidateQueries({ queryKey: ['snapshots-instances'] })
  }

  const createMutation = useMutation({
    mutationFn: (values: { name: string; description?: string; retentionDays?: number }) =>
      api.post(`/instances/${effective}/snapshots`, {
        name: values.name,
        description: values.description || 'Manual snapshot',
        expires_at: values.retentionDays && values.retentionDays > 0
          ? new Date(Date.now() + values.retentionDays * 24 * 60 * 60 * 1000).toISOString()
          : undefined,
      }),
    onSuccess: () => {
      message.success('Snapshot created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Snapshot failed'),
  })

  const restoreMutation = useMutation({
    mutationFn: (snap: string) => api.post(`/instances/${effective}/snapshots/${snap}/restore`),
    onSuccess: () => {
      message.success('Restore started — the instance will be rolled back to this snapshot')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Restore failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (snap: string) => api.delete(`/instances/${effective}/snapshots/${snap}`),
    onSuccess: () => {
      message.success('Snapshot deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<Snap>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200, render: (n: string) => <b>{n}</b> },
    { title: 'Description', dataIndex: 'description', key: 'description', render: (d?: string) => d || '—' },
    { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', width: 200, render: (v: string) => fmtDate(v) },
    { title: 'Expires', dataIndex: 'expiresAt', key: 'expiresAt', width: 200, render: (v: string) => v && v !== '0001-01-01T00:00:00Z' ? fmtDate(v) : <Tag>never</Tag> },
    { title: 'Stateful', dataIndex: 'stateful', key: 'stateful', width: 90, render: (v: boolean) => (v ? <Tag color="purple">yes</Tag> : <Tag>no</Tag>) },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 170,
      render: (_, record) => (
        <Space>
          <Popconfirm
            title={`Restore snapshot ${record.name}?`}
            description="The instance will be rolled back to this point in time."
            okText="Restore"
            onConfirm={() => restoreMutation.mutate(record.name)}
          >
            <Button size="small" type="link" icon={<PlayCircleOutlined />}>Restore</Button>
          </Popconfirm>
          <Popconfirm title={`Delete snapshot ${record.name}?`} onConfirm={() => deleteMutation.mutate(record.name)}>
            <Button size="small" type="default" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Snapshots"
        subtitle="Point-in-time snapshots of containers and virtual machines"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} disabled={!effective} onClick={() => { form.resetFields(); setCreateOpen(true) }}>
              Create Snapshot
            </Button>
          </Space>
        }
      />
      <Card>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16 }}>
          <span style={{ color: 'var(--ovcp-text-secondary)', fontSize: 13 }}>Instance:</span>
          <Select
            style={{ width: 320 }}
            showSearch
            optionFilterProp="label"
            value={effective}
            loading={isLoading}
            onChange={setSelected}
            options={(instances ?? []).map((i) => ({
              value: i.name,
              label: `${i.name} (${i.type === 'virtual-machine' ? 'VM' : 'LXC'}, ${i.status})`,
            }))}
          />
          {instance && (
            <Space size={4}>
              <Tag color={instance.status === 'running' ? 'success' : 'default'}>{instance.status}</Tag>
              {instance.ip && <Tag icon={<ClockCircleOutlined />}>{instance.ip}</Tag>}
            </Space>
          )}
        </div>

        <Table
          columns={columns}
          dataSource={snapshots ?? []}
          loading={snapsLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: !effective ? (
              <EmptyState title="Select an instance" description="Pick an instance to see its snapshots." />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={
                <span>
                  No snapshots yet for <b>{effective}</b>.
                  <div style={{ marginTop: 8 }}>
                    <Button type="primary" size="small" icon={<FolderOpenOutlined />} onClick={() => { form.resetFields(); setCreateOpen(true) }}>
                      Create first snapshot
                    </Button>
                  </div>
                </span>
              } />
            ),
          }}
        />
      </Card>

      <Modal
        title={`Create Snapshot — ${effective ?? ''}`}
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createMutation.isPending}
        okText="Create"
        width={480}
      >
        <Form form={form} layout="vertical" onFinish={(values) => createMutation.mutate(values)}>
          <Form.Item name="name" label="Snapshot name" rules={[{ required: true, message: 'Enter a snapshot name' }]}>
            <Input placeholder="e.g. snapshot-2026-09-11" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="e.g. state before applying the release update" />
          </Form.Item>
          <Form.Item name="retentionDays" label="Auto-expire after (days)" extra="Leave empty to keep the snapshot forever">
            <InputNumber min={0} max={3650} placeholder="e.g. 7" style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}