import { useState } from 'react'
import {
  Card, Table, Tag, Button, Space, Switch, Tooltip, message, Popconfirm,
  Modal, Form, Input, Select, InputNumber, Dropdown, Drawer,
} from 'antd'
import {
  ReloadOutlined, PlayCircleOutlined, ScheduleOutlined, PlusOutlined,
  EditOutlined, EllipsisOutlined, DatabaseOutlined, CopyOutlined,
  DeleteOutlined, ClockCircleOutlined,
} from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { PageHeader } from '../components/PageHeader'
import { api } from '../services/api'
import { formatDate, formatBytes, useInstances } from '../services/backup'
import { EmptyState } from '../components/EmptyState'

interface Job {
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

interface RecoveryPoint {
  id: string
  policyId: string
  instanceName: string
  project: string
  archivePath: string
  archiveSize: number
  status: string
  error?: string
  snapshotName?: string
  createdAt?: string
  completedAt?: string
  policyName?: string
}

function nextRun(j: Job): string {
  if (!j.enabled) return '—'
  const base = j.lastRunAt ? new Date(j.lastRunAt) : new Date(j.createdAt)
  if (j.cron) {
    return `cron: ${j.cron}`
  }
  if (j.intervalMinutes && j.intervalMinutes > 0) {
    const next = new Date(base.getTime() + j.intervalMinutes * 60_000)
    return `≈ ${formatDate(next.toISOString())}`
  }
  return 'manual only'
}

function scheduleModeOf(j: Pick<Job, 'cron' | 'intervalMinutes'>): 'interval' | 'cron' | 'manual' {
  if (j.cron) return 'cron'
  if (j.intervalMinutes && j.intervalMinutes > 0) return 'interval'
  return 'manual'
}

export function Jobs() {
  const [form] = Form.useForm()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Job | null>(null)
  const [runsOf, setRunsOf] = useState<Job | null>(null)

  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery<Job[]>({
    queryKey: ['backup-policies'],
    queryFn: () => api.get('/backup/policies').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })
  const scheduleMode: string | undefined = Form.useWatch('scheduleMode', form)
  const targetType: string | undefined = Form.useWatch('targetType', form)

  const { data: instances } = useInstances()
  const instanceOptions = (instances ?? []).map((i: any) => ({
    label: `${i.name}  ·  ${i.project}`,
    value: i.name,
  }))

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['backup-policies'] })

  const runMutation = useMutation({
    mutationFn: (id: string) => api.post(`/backup/policies/${id}/run`),
    onSuccess: () => message.success('Job started'),
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Start failed'),
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => api.put(`/backup/policies/${id}`, { enabled }),
    onSuccess: () => {
      message.success('Job updated')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/backup/policies', values),
    onSuccess: () => {
      message.success('Backup job created')
      setCreateOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: any }) => api.put(`/backup/policies/${id}`, values),
    onSuccess: () => {
      message.success('Backup job updated')
      setCreateOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/backup/policies/${id}`),
    onSuccess: () => {
      message.success('Backup job deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const cloneMutation = useMutation({
    mutationFn: (id: string) => api.post(`/backup/policies/${id}/clone`),
    onSuccess: (res, id) => {
      const source = data?.find((p) => p.id === id)
      message.success('Backup job cloned')
      invalidate()
      setEditing({
        ...(source ?? { targetType: 'instance', project: 'default', intervalMinutes: 1440, retentionCount: 7, enabled: true, createdAt: '' }),
        id: res.data?.id,
        name: res.data?.name,
        enabled: false,
      } as Job)
      setCreateOpen(true)
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Clone failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    form.setFieldsValue({
      targetType: 'instance',
      project: 'default',
      scheduleMode: 'interval',
      intervalMinutes: 1440,
      retentionCount: 7,
      enabled: true,
    })
    setCreateOpen(true)
  }

  const openEdit = (j: Job) => {
    setEditing(j)
    form.setFieldsValue({
      name: j.name,
      description: j.description,
      targetType: j.targetType,
      target: j.target ?? undefined,
      project: j.project,
      scheduleMode: scheduleModeOf(j),
      intervalMinutes: j.intervalMinutes || 1440,
      cron: j.cron,
      retentionCount: j.retentionCount,
      enabled: j.enabled,
    })
    setCreateOpen(true)
  }

  const confirmDelete = (j: Job) => {
    Modal.confirm({
      title: `Delete backup job "${j.name}"?`,
      content: 'The job and all its recovery points will be removed permanently.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      onOk: () => deleteMutation.mutate(j.id),
    })
  }

  const instanceTag = (name: string) => (
    <Tag color="geekblue" style={{ margin: 0, fontSize: 11 }}>{name}</Tag>
  )

  const columns: ColumnType<Job>[] = [
    {
      title: 'Job',
      dataIndex: 'name',
      key: 'name',
      width: 200,
      render: (v: string, j) => (
        <Space size={6}>
          <ScheduleOutlined style={{ color: 'var(--ovcp-primary)' }} />
          <span style={{ fontWeight: 600 }}>{v}</span>
          {!j.enabled && <Tag style={{ fontSize: 10, margin: 0 }}>disabled</Tag>}
        </Space>
      ),
    },
    {
      title: 'Target',
      key: 'target',
      width: 190,
      render: (_, j) => (
        <div>
          <Space size={4}>
            {j.targetType === 'all' ? <span>All instances</span> : instanceTag(j.target || '—')}
          </Space>
          <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>{j.project}</div>
        </div>
      ),
    },
    {
      title: 'Schedule',
      key: 'schedule',
      width: 190,
      render: (_, j) => (
        <span className="mono" style={{ fontSize: 12 }}>
          {j.cron ? `cron ${j.cron}` : j.intervalMinutes > 0 ? `every ${j.intervalMinutes} min` : 'manual'}
        </span>
      ),
    },
    {
      title: 'Next run',
      key: 'nextRun',
      width: 170,
      render: (_, j) => <span style={{ fontSize: 12 }}>{nextRun(j)}</span>,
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
      title: 'Last run',
      dataIndex: 'lastRunAt',
      key: 'lastRun',
      width: 150,
      render: (v?: string, j?: Job) => (
        <div>
          <div style={{ fontSize: 12 }}>{formatDate(v)}</div>
          {j?.lastStatus && (
            <Tag color={j.lastStatus === 'completed' ? 'success' : j.lastStatus === 'error' ? 'error' : 'processing'} style={{ fontSize: 10 }}>
              {j.lastStatus}
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Enabled',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 90,
      render: (v: boolean, j) => (
        <Switch size="small" checked={v} loading={toggleMutation.isPending} onChange={(c) => toggleMutation.mutate({ id: j.id, enabled: c })} />
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      render: (_, j) => (
        <Space size={4}>
          <Tooltip title="Run now">
            <Button size="small" type="primary" ghost icon={<PlayCircleOutlined />} loading={runMutation.isPending} onClick={() => runMutation.mutate(j.id)} />
          </Tooltip>
          <Tooltip title="Edit">
            <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(j)} />
          </Tooltip>
          <Dropdown
            menu={{
              items: [
                { key: 'runs', icon: <DatabaseOutlined />, label: 'View runs' },
                { key: 'clone', icon: <CopyOutlined />, label: 'Clone' },
                { type: 'divider' as const },
                { key: 'delete', icon: <DeleteOutlined />, label: 'Delete', danger: true },
              ],
              onClick: ({ key, domEvent }) => {
                domEvent.stopPropagation()
                if (key === 'runs') setRunsOf(j)
                else if (key === 'clone') cloneMutation.mutate(j.id)
                else if (key === 'delete') confirmDelete(j)
              },
            }}
            trigger={['click']}
          >
            <Button size="small" icon={<EllipsisOutlined />} />
          </Dropdown>
        </Space>
      ),
    },
  ]

  const modalTitle = editing ? `Edit Job — ${editing.name}` : 'Create Backup Job'

  const handleSubmit = (values: any) => {
    const body: any = {
      name: values.name,
      description: values.description,
      targetType: values.targetType,
      target: values.targetType === 'all' ? null : values.target,
      project: values.project,
      retentionCount: values.retentionCount,
      enabled: values.enabled,
    }
    if (values.scheduleMode === 'interval') {
      body.intervalMinutes = values.intervalMinutes
      body.cron = null
    } else if (values.scheduleMode === 'cron') {
      body.cron = values.cron
      body.intervalMinutes = 0
    } else {
      body.intervalMinutes = 0
      body.cron = null
    }
    if (editing) {
      updateMutation.mutate({ id: editing.id, values: body })
    } else {
      createMutation.mutate(body)
    }
  }

  return (
    <div>
      <PageHeader
        title="Jobs"
        subtitle="Scheduled backup jobs — what runs, when, its last result and full backup administration"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
            <Button size="small" type="primary" icon={<PlusOutlined />} onClick={openCreate}>Create Job</Button>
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
                title="No scheduled jobs"
                description="Create a backup job to protect instances on a schedule. Tests should be run against the teste-backup container."
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={modalTitle}
        open={createOpen}
        onCancel={() => { setCreateOpen(false); setEditing(null); form.resetFields() }}
        onOk={() => form.submit()}
        confirmLoading={editing ? updateMutation.isPending : createMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
        width={640}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
        >
          <Form.Item name="name" label="Job name" rules={[{ required: true, message: 'Enter a job name' }]}>
            <Input placeholder="e.g. daily-teste-backup" disabled={false} />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} placeholder="What this job protects" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="targetType" label="Target type" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Select options={[
                { label: 'Specific instance', value: 'instance' },
                { label: 'All instances (project)', value: 'all' },
              ]} />
            </Form.Item>
            <Form.Item name="project" label="Project" rules={[{ required: true, message: 'Project is required' }]} style={{ flex: 1 }}>
              <Input placeholder="default" />
            </Form.Item>
          </Space>
          {targetType === 'instance' && (
            <Form.Item name="target" label="Instance (LXC)" rules={[{ required: true, message: 'Select the instance to protect' }]}>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Select instance"
                options={instanceOptions}
              />
            </Form.Item>
          )}
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="scheduleMode" label="Schedule" rules={[{ required: true }]} style={{ flex: 1 }}>
              <Select options={[
                { label: 'Every N minutes', value: 'interval' },
                { label: 'Cron expression', value: 'cron' },
                { label: 'Manual only', value: 'manual' },
              ]} />
            </Form.Item>
            {scheduleMode === 'interval' && (
              <Form.Item name="intervalMinutes" label="Interval (minutes)" rules={[{ required: true }]} style={{ flex: 1 }}>
                <InputNumber min={1} style={{ width: '100%' }} />
              </Form.Item>
            )}
            {scheduleMode === 'cron' && (
              <Form.Item name="cron" label="Cron expression" rules={[{ required: true, message: 'Enter a cron expression' }]} style={{ flex: 1 }}>
                <Input placeholder="0 2 * * *" />
              </Form.Item>
            )}
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="retentionCount" label="Retention (recovery points)" rules={[{ required: true }]} style={{ flex: 1 }}>
              <InputNumber min={1} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="enabled" label="Enable schedule" valuePropName="checked" style={{ flex: 1 }}>
              <Switch />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <RunsDrawer job={runsOf} onClose={() => setRunsOf(null)} onChanged={invalidate} />
    </div>
  )
}

function RunsDrawer({ job, onClose, onChanged }: { job: Job | null; onClose: () => void; onChanged: () => void }) {
  const queryClient = useQueryClient()
  const { data, isLoading } = useQuery<RecoveryPoint[]>({
    queryKey: ['backup-recovery-points', job?.id],
    queryFn: () => api.get('/backup/recovery-points', { params: { policyId: job?.id } }).then((r) => r.data?.data ?? []),
    enabled: !!job,
    refetchInterval: 30000,
  })

  const deletePoint = useMutation({
    mutationFn: (id: string) => api.delete(`/backup/recovery-points/${id}`),
    onSuccess: () => {
      message.success('Recovery point deleted')
      queryClient.invalidateQueries({ queryKey: ['backup-recovery-points', job?.id] })
      onChanged()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const columns: ColumnType<RecoveryPoint>[] = [
    {
      title: 'Instance',
      dataIndex: 'instanceName',
      key: 'instance',
      render: (v: string, r) => (
        <Space size={4}>
          <ScheduleOutlined style={{ color: 'var(--ovcp-primary)' }} />
          <span style={{ fontWeight: 600 }}>{v}</span>
          <Tag style={{ fontSize: 10, margin: 0 }}>{r.project}</Tag>
        </Space>
      ),
    },
    {
      title: 'Snapshot',
      dataIndex: 'snapshotName',
      key: 'snapshot',
      render: (v?: string) => (v ? <span className="mono" style={{ fontSize: 12 }}>{v}</span> : '—'),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (s: string, r) => (
        <div>
          <Tag color={s === 'completed' ? 'success' : s === 'running' ? 'processing' : 'error'} style={{ fontSize: 10 }}>{s}</Tag>
          {r.error && <div style={{ fontSize: 11, color: 'var(--ovcp-error)', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.error}</div>}
        </div>
      ),
    },
    {
      title: 'Size',
      dataIndex: 'archiveSize',
      key: 'size',
      width: 90,
      render: (v: number) => formatBytes(v),
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'created',
      width: 160,
      render: (v?: string) => (
        <Space size={4}>
          <ClockCircleOutlined style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }} />
          <span style={{ fontSize: 12 }}>{formatDate(v)}</span>
        </Space>
      ),
    },
    {
      title: 'Completed',
      dataIndex: 'completedAt',
      key: 'completed',
      width: 160,
      render: (v?: string) => <span style={{ fontSize: 12 }}>{formatDate(v)}</span>,
    },
    {
      title: '',
      key: 'actions',
      width: 60,
      render: (_, r) => (
        <Popconfirm title="Delete this recovery point?" onConfirm={() => deletePoint.mutate(r.id)}>
          <Button size="small" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ]

  return (
    <Drawer
      title={job ? `Runs — ${job.name}` : 'Runs'}
      open={!!job}
      onClose={onClose}
      width={860}
    >
      <div style={{ marginBottom: 12, color: 'var(--ovcp-text-secondary)' }}>
        {job && (
          <span>
            {job.targetType === 'all' ? 'All instances' : job.target} · {job.project} ·{' '}
            {job.cron ? `cron ${job.cron}` : job.intervalMinutes > 0 ? `every ${job.intervalMinutes} min` : 'manual'} · retention {job.retentionCount}
          </span>
        )}
      </div>
      <Table
        size="small"
        rowKey="id"
        loading={isLoading}
        dataSource={data ?? []}
        pagination={{ pageSize: 10 }}
        locale={{
          emptyText: (
            <EmptyState
              title="No runs yet"
              description="This job has not produced recovery points. Run the job now to create the first recovery point."
            />
          ),
        }}
        columns={columns}
      />
    </Drawer>
  )
}