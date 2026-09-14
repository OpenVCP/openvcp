import { Card, Table, Tag, Button, Space, Modal, Form, Input, InputNumber, Select, Switch, message, Popconfirm, Tooltip } from 'antd'
import { PlusOutlined, ReloadOutlined, PlayCircleOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../services/api'
import { formatDate } from '../../services/backup'
import { useState } from 'react'

interface Policy {
  id: string
  name: string
  description?: string
  targetType: 'instance' | 'all'
  target?: string
  project: string
  intervalMinutes: number
  cron?: string
  retentionCount: number
  enabled: boolean
  status: string
  lastStatus?: string
  lastError?: string
  lastRunAt?: string
  createdAt: string
}

function scheduleLabel(p: Policy): string {
  if (p.cron) return `cron ${p.cron}`
  if (p.intervalMinutes && p.intervalMinutes > 0) return `every ${p.intervalMinutes >= 1440 ? `${Math.round(p.intervalMinutes / 1440)} day(s)` : `${p.intervalMinutes} min`}`
  return 'manual'
}

export function ProtectionPolicies() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Policy | null>(null)

  const { data, isLoading } = useQuery<Policy[]>({
    queryKey: ['backup-policies'],
    queryFn: () => api.get('/backup/policies').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['backup-policies'] })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing
        ? api.put(`/backup/policies/${editing.id}`, { ...values, targetType: editing.targetType })
        : api.post('/backup/policies', values),
    onSuccess: () => {
      message.success(editing ? 'Policy updated' : 'Policy created')
      setModalOpen(false)
      setEditing(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const runMutation = useMutation({
    mutationFn: (id: string) => api.post(`/backup/policies/${id}/run`),
    onSuccess: () => message.success('Backup started'),
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Start failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/backup/policies/${id}`),
    onSuccess: () => {
      message.success('Policy deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.put(`/backup/policies/${id}`, { enabled }),
    onSuccess: () => {
      message.success('Policy updated')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const [form] = Form.useForm()

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      targetType: 'instance',
      project: 'default',
      intervalMinutes: 1440,
      retentionCount: 7,
      enabled: true,
    })
    setModalOpen(true)
  }

  const openEdit = (p: Policy) => {
    setEditing(p)
    form.setFieldsValue({
      name: p.name,
      description: '',
      targetType: p.targetType,
      target: p.target,
      project: p.project,
      intervalMinutes: p.intervalMinutes,
      cron: p.cron,
      retentionCount: p.retentionCount,
      enabled: p.enabled,
    })
    setModalOpen(true)
  }

  const statusColor = (s?: string) => {
    if (s === 'completed') return 'success'
    if (s === 'error') return 'error'
    if (s === 'interrupted') return 'warning'
    if (s === 'idle') return 'default'
    return 'processing'
  }

  const columns: ColumnType<Policy>[] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      width: 190,
      render: (v: string, r) => (
        <div>
          <span style={{ fontWeight: 600 }}>{v}</span>
          <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>{r.description || '—'}</div>
        </div>
      ),
    },
    {
      title: 'Target',
      key: 'target',
      width: 170,
      render: (_, r) => (
        <div>
          <span>{r.targetType === 'all' ? 'All instances' : r.target || '—'}</span>
          <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>project: {r.project}</div>
        </div>
      ),
    },
    {
      title: 'Schedule',
      key: 'schedule',
      width: 150,
      render: (_, r) => <span className="mono">{scheduleLabel(r)}</span>,
    },
    {
      title: 'Retention',
      dataIndex: 'retentionCount',
      key: 'retention',
      width: 80,
      align: 'center' as const,
      render: (v: number) => <Tag>{v}</Tag>,
    },
    {
      title: 'Enabled',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 90,
      render: (v: boolean, r) => (
        <Switch
          size="small"
          checked={v}
          loading={toggleMutation.isPending}
          onChange={(checked) => toggleMutation.mutate({ id: r.id, enabled: checked })}
        />
      ),
    },
    {
      title: 'Status',
      key: 'status',
      width: 130,
      render: (_, r) => (
        <div>
          <Tag color={statusColor(r.lastStatus || r.status)}>{r.lastStatus || r.status}</Tag>
          {r.lastError && (
            <Tooltip title={r.lastError}>
              <div style={{ fontSize: 11, color: 'var(--ovcp-error)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {r.lastError}
              </div>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Last Run',
      dataIndex: 'lastRunAt',
      key: 'lastRunAt',
      width: 140,
      render: (v?: string) => formatDate(v),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 195,
      render: (_, r) => (
        <Space>
          <Tooltip title="Run backup now">
            <Button size="small" type="primary" ghost icon={<PlayCircleOutlined />} loading={runMutation.isPending} onClick={() => runMutation.mutate(r.id)} />
          </Tooltip>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(r)}>Edit</Button>
          <Popconfirm
            title="Delete this policy?"
            description="The policy and its recovery points will be removed."
            onConfirm={() => deleteMutation.mutate(r.id)}
          >
            <Button size="small" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Policies"
        subtitle="Backup policies — what to protect, when, and retention"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add Policy</Button>
          </Space>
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
                title="No policies"
                description="Create a policy to define what instances to protect, how often, and how long to retain recovery points."
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? `Edit Policy — ${editing.name}` : 'New Backup Policy'}
        open={modalOpen}
        onCancel={() => { setModalOpen(false); setEditing(null) }}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
        width={620}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. db-servers-nightly" disabled={!!editing} />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="targetType" label="Target Type" style={{ flex: 1 }}>
              <Select
                options={[
                  { label: 'Specific instance', value: 'instance' },
                  { label: 'All instances', value: 'all' },
                ]}
                disabled={!!editing}
              />
            </Form.Item>
            <Form.Item name="target" label="Target instance" style={{ flex: 1 }}>
              <Input placeholder="instance-name" disabled={!!editing} />
            </Form.Item>
          </Space>
          <Form.Item name="project" label="Project">
            <Select
              options={[
                { label: 'default', value: 'default' },
                { label: 'vdc-dc-vg005', value: 'vdc-dc-vg005' },
                { label: 'vdc-dc-vg007', value: 'vdc-dc-vg007' },
                { label: 'vdc-dc-vg009', value: 'vdc-dc-vg009' },
              ]}
            />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="intervalMinutes" label="Interval (minutes)" style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} placeholder="1440" />
            </Form.Item>
            <Form.Item name="retentionCount" label="Retention (points)" style={{ flex: 1 }}>
              <InputNumber min={0} style={{ width: '100%' }} placeholder="7" />
            </Form.Item>
          </Space>
          <Form.Item name="cron" label="Cron expression (optional, overrides interval)">
            <Input placeholder="0 2 * * *" />
          </Form.Item>
          <Form.Item name="enabled" label="Enabled" valuePropName="checked">
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}