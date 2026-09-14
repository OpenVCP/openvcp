import { Card, Table, Tag, Button, Space, Select, Input, Modal, Form, Switch, message, Popconfirm, Tooltip } from 'antd'
import { ReloadOutlined, DownloadOutlined, RocketOutlined, DeleteOutlined, FilterOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { useState } from 'react'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../services/api'
import { formatBytes, formatDate } from '../../services/backup'

interface RecoveryPoint {
  id: string
  policyId: string
  policyName?: string
  instanceName: string
  project: string
  archivePath: string
  archiveSize: number
  status: string
  error?: string
  snapshotName?: string
  createdAt?: string
  completedAt?: string
}

export function ProtectionRecoveryPoints() {
  const queryClient = useQueryClient()
  const [statusFilter, setStatusFilter] = useState('')
  const [instanceFilter, setInstanceFilter] = useState('')
  const [restoring, setRestoring] = useState<RecoveryPoint | null>(null)
  const [form] = Form.useForm()

  const { data: points, isLoading } = useQuery<RecoveryPoint[]>({
    queryKey: ['backup-recovery-points'],
    queryFn: () =>
      api.get('/backup/recovery-points', { params: { status: statusFilter || undefined } }).then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['backup-recovery-points'] })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/backup/recovery-points/${id}`),
    onSuccess: () => {
      message.success('Recovery point deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const restoreMutation = useMutation({
    mutationFn: ({ id, targetName, overwrite }: { id: string; targetName?: string; overwrite: boolean }) =>
      api.post('/backup/dr/restore', { recoveryPointId: id, targetName, overwrite }),
    onSuccess: () => {
      message.success('Restore started')
      setRestoring(null)
      form.resetFields()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Restore failed'),
  })

  const handleDownload = (record: RecoveryPoint) => {
    api.get(`/backup/recovery-points/${record.id}/download`, { responseType: 'blob' })
      .then((res) => {
        const url = window.URL.createObjectURL(res.data as Blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${record.instanceName}-${record.snapshotName || record.id}.tar.gz`
        a.click()
        window.URL.revokeObjectURL(url)
      })
      .catch((e) => message.error(e?.response?.data?.detail || e?.message || 'Download failed'))
  }

  const filtered = (points ?? []).filter((p) =>
    !instanceFilter || p.instanceName.toLowerCase().includes(instanceFilter.toLowerCase())
  )

  const uniqueInstances = (points ?? []).filter((p, i, a) => a.findIndex((x) => x.instanceName === p.instanceName) === i)

  const columns: ColumnType<RecoveryPoint>[] = [
    {
      title: 'Instance',
      dataIndex: 'instanceName',
      key: 'instanceName',
      width: 160,
      render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
    },
    {
      title: 'Policy',
      dataIndex: 'policyName',
      key: 'policyName',
      width: 150,
      render: (v?: string) => v || '—',
    },
    {
      title: 'Snapshot',
      dataIndex: 'snapshotName',
      key: 'snapshotName',
      width: 200,
      render: (v?: string) => <span className="mono" style={{ fontSize: 12 }}>{v || '—'}</span>,
    },
    { title: 'Project', dataIndex: 'project', key: 'project', width: 110 },
    {
      title: 'Size',
      dataIndex: 'archiveSize',
      key: 'size',
      width: 100,
      render: (v: number) => <span style={{ fontVariantNumeric: 'tabular-nums' }}>{formatBytes(v)}</span>,
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 110,
      render: (s: string, r) => (
        <Tooltip title={r.error}>
          <Tag color={s === 'completed' ? 'success' : s === 'failed' ? 'error' : 'processing'}>{s}</Tag>
        </Tooltip>
      ),
    },
    {
      title: 'Completed',
      dataIndex: 'completedAt',
      key: 'completedAt',
      width: 150,
      render: (v?: string) => formatDate(v),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 200,
      render: (_, r) => {
        const isCompleted = r.status === 'completed'
        return (
          <Space>
            <Tooltip title="Download archive">
              <Button size="small" icon={<DownloadOutlined />} disabled={!isCompleted} onClick={() => handleDownload(r)} />
            </Tooltip>
            <Tooltip title="Restore to an instance">
              <Button size="small" type="primary" ghost icon={<RocketOutlined />} disabled={!isCompleted} onClick={() => { setRestoring(r); form.setFieldsValue({ targetName: `restored-${r.instanceName}`, overwrite: false }) }}>
                Restore
              </Button>
            </Tooltip>
            <Popconfirm
              title="Delete this recovery point?"
              description="The stored archive will be removed permanently."
              onConfirm={() => deleteMutation.mutate(r.id)}
            >
              <Button size="small" danger icon={<DeleteOutlined />} />
            </Popconfirm>
          </Space>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Recovery Points"
        subtitle="Point-in-time archives — download, restore or delete"
        actions={
          <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
        }
      />
      <Card size="small">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FilterOutlined style={{ color: 'var(--ovcp-text-tertiary)' }} />
            <Select
              size="small"
              allowClear
              placeholder="All statuses"
              style={{ width: 160 }}
              value={statusFilter || undefined}
              onChange={(v) => setStatusFilter(v ?? '')}
              options={[
                { label: 'Completed', value: 'completed' },
                { label: 'Running', value: 'running' },
                { label: 'Failed', value: 'failed' },
              ]}
            />
          </div>
          <Input
            size="small"
            allowClear
            placeholder="Filter by instance…"
            style={{ width: 200 }}
            value={instanceFilter}
            onChange={(e) => setInstanceFilter(e.target.value)}
            prefix={<FilterOutlined style={{ color: 'var(--ovcp-text-tertiary)' }} />}
          />
          <div style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--ovcp-text-tertiary)', alignSelf: 'center' }}>
            {filtered.length} of {(points ?? []).length} points · instance(s): {uniqueInstances.map((p) => p.instanceName).join(', ') || '—'}
          </div>
        </div>
        <Table
          columns={columns}
          dataSource={filtered}
          loading={isLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 15, showSizeChanger: true }}
          locale={{
            emptyText: (
              <EmptyState
                title="No recovery points"
                description="Recovery points are produced each time a backup policy runs. Trigger one from Policies or run the scheduler."
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={`Restore — ${restoring?.instanceName ?? ''}`}
        open={!!restoring}
        onCancel={() => setRestoring(null)}
        onOk={() => restoreMutation.mutate({
          id: restoring!.id,
          targetName: form.getFieldValue('targetName'),
          overwrite: !!form.getFieldValue('overwrite'),
        })}
        confirmLoading={restoreMutation.isPending}
        okText="Restore"
        width={520}
        destroyOnClose
      >
        <Form form={form} layout="vertical">
          <Form.Item name="targetName" label="Target instance name" rules={[{ required: true, message: 'Enter a target instance name' }]}>
            <Input placeholder="restored-app-01" />
          </Form.Item>
          <Form.Item
            name="overwrite"
            label="Overwrite existing instance"
            valuePropName="checked"
            extra="If an instance with the target name already exists it will be deleted and replaced."
          >
            <Switch />
          </Form.Item>
          <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
            Snapshot <span className="mono">{restoring?.snapshotName || '—'}</span> ({formatBytes(restoring?.archiveSize)}) from{' '}
            <span className="mono">{restoring?.completedAt || '—'}</span>
          </div>
        </Form>
      </Modal>
    </div>
  )
}