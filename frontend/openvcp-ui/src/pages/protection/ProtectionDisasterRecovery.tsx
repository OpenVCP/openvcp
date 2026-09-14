import { Card, Row, Col, Table, Tag, Button, Form, Input, Switch, Modal, message, Alert } from 'antd'
import { RocketOutlined, SecurityScanOutlined, DatabaseOutlined, ClockCircleOutlined, HddOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../services/api'
import { formatBytes, formatDate } from '../../services/backup'
import { EmptyState } from '../../components/EmptyState'

interface DrOverview {
  recoveryPoints: number
  totalBytes: number
  protectedInstances: number
  policiesActive: number
  lastRecoveryPoint?: string
}

interface RecoveryPoint {
  id: string
  instanceName: string
  project: string
  archiveSize: number
  status: string
  snapshotName?: string
  completedAt?: string
  policyName?: string
}

interface BackupInstance {
  id: string
  name: string
  project: string
  type: string
  status: string
}

export function ProtectionDisasterRecovery() {
  const queryClient = useQueryClient()
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [restoring, setRestoring] = useState<RecoveryPoint | null>(null)
  const [form] = Form.useForm()

  const { data: overview } = useQuery<DrOverview>({
    queryKey: ['backup-dr-overview'],
    queryFn: () => api.get('/backup/dr/overview').then((r) => r.data),
    refetchInterval: 30000,
  })

  const { data: points, isLoading: pointsLoading } = useQuery<RecoveryPoint[]>({
    queryKey: ['backup-completed-points'],
    queryFn: () => api.get('/backup/recovery-points', { params: { status: 'completed' } }).then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const { data: instances, isLoading: instancesLoading } = useQuery<BackupInstance[]>({
    queryKey: ['backup-instances'],
    queryFn: () => api.get('/backup/instances').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['backup-completed-points'] })

  const restoreMutation = useMutation({
    mutationFn: ({ id, targetName, overwrite }: { id: string; targetName: string; overwrite: boolean }) =>
      api.post('/backup/dr/restore', { recoveryPointId: id, targetName: targetName.trim(), overwrite }),
    onSuccess: () => {
      message.success('Restore started. The instance will be created and started.')
      setRestoreOpen(false)
      setRestoring(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Restore failed'),
  })

  const lastRpo = overview?.lastRecoveryPoint ? formatDate(overview.lastRecoveryPoint) : 'never'

  return (
    <div>
      <PageHeader title="Disaster Recovery" subtitle="Restore protected instances on-demand from recovery points" />

      {(!overview || overview.recoveryPoints === 0) && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="No recovery points available yet"
          description="Recovery points are created automatically when a backup policy runs. Once at least one completed point exists, you can restore/rebuild any protected instance."
        />
      )}

      <Row gutter={[12, 12]}>
        <StatCard title="Recovery Points" value={overview?.recoveryPoints ?? '—'} sub="available archives" icon={<DatabaseOutlined />} color="var(--ovcp-info)" />
        <StatCard title="Protected Instances" value={overview?.protectedInstances ?? '—'} sub="covered by policies" icon={<SecurityScanOutlined />} color="var(--ovcp-success)" />
        <StatCard title="Data Protected" value={formatBytes(overview?.totalBytes)} sub="total archive bytes" icon={<HddOutlined />} color="var(--ovcp-warning)" />
        <StatCard title="Last RPO" value={lastRpo} sub="Recovery Point Objective" icon={<ClockCircleOutlined />} color="var(--ovcp-primary)" />
      </Row>

      <Card size="small" title="Recovery Points" style={{ marginTop: 12 }}>
        <Table
          dataSource={points ?? []}
          loading={pointsLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 10 }}
          locale={{
            emptyText: (
              <EmptyState
                title="No completed recovery points"
                description="Run a backup policy to produce a restorable recovery point."
              />
            ),
          }}
          columns={[
            {
              title: 'Instance',
              dataIndex: 'instanceName',
              key: 'instanceName',
              render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span>,
            },
            { title: 'Policy', dataIndex: 'policyName', key: 'policyName', render: (v?: string) => v || '—' },
            { title: 'Snapshot', dataIndex: 'snapshotName', key: 'snapshotName', render: (v?: string) => <span className="mono" style={{ fontSize: 12 }}>{v || '—'}</span> },
            { title: 'Size', dataIndex: 'archiveSize', key: 'size', render: (v: number) => formatBytes(v) },
            { title: 'Completed', dataIndex: 'completedAt', key: 'completedAt', render: (v?: string) => formatDate(v) },
            { title: 'Project', dataIndex: 'project', key: 'project', width: 100 },
            {
              title: 'Actions',
              key: 'actions',
              width: 130,
              render: (_, r) => (
                <Button
                  type="primary"
                  size="small"
                  ghost
                  icon={<RocketOutlined />}
                  onClick={() => {
                    setRestoring(r)
                    form.setFieldsValue({ targetName: `restored-${r.instanceName}`, overwrite: false })
                    setRestoreOpen(true)
                  }}
                >
                  Restore
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Card size="small" title="Protected Instances" style={{ marginTop: 12 }}>
        <Table
          dataSource={instances ?? []}
          loading={instancesLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 10 }}
          columns={[
            { title: 'Name', dataIndex: 'name', key: 'name', render: (v: string) => <span style={{ fontWeight: 600 }}>{v}</span> },
            { title: 'Project', dataIndex: 'project', key: 'project' },
            {
              title: 'Type',
              dataIndex: 'type',
              key: 'type',
              render: (t: string) => <Tag color={t === 'vm' ? 'purple' : 'cyan'}>{t === 'vm' ? 'Virtual Machine' : 'Container'}</Tag>,
            },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              render: (s: string) => <Tag color={s === 'running' ? 'success' : s === 'stopped' ? 'default' : 'warning'}>{s}</Tag>,
            },
          ]}
        />
      </Card>

      <Modal
        title={`Disaster Recovery Restore — ${restoring?.instanceName ?? ''}`}
        open={restoreOpen}
        onCancel={() => setRestoreOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={restoreMutation.isPending}
        okText="Restore"
        width={540}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) =>
            restoreMutation.mutate({
              id: restoring!.id,
              targetName: values.targetName as string,
              overwrite: !!values.overwrite,
            })
          }
        >
          <div style={{ marginBottom: 12, fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
            Restore will import the archive, create the instance and start it. Snapshot{' '}
            <span className="mono">{restoring?.snapshotName || '—'}</span>, {formatBytes(restoring?.archiveSize)}, created{' '}
            {formatDate(restoring?.completedAt)}.
          </div>
          <Form.Item name="targetName" label="Target instance name" rules={[{ required: true, message: 'Enter a target instance name' }]}>
            <Input placeholder="restored-app-01" />
          </Form.Item>
          <Form.Item
            name="overwrite"
            label="Overwrite existing instance"
            valuePropName="checked"
            extra="If the target instance already exists it will be deleted before restoring."
          >
            <Switch />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}

function StatCard({ title, value, sub, icon, color }: { title: string; value: React.ReactNode; sub: string; icon: React.ReactNode; color: string }) {
  return (
    <Col xs={24} sm={12} lg={6}>
      <Card size="small">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', textTransform: 'uppercase', letterSpacing: 0.4 }}>{title}</div>
          <span style={{ fontSize: 18, color }}>{icon}</span>
        </div>
        <div style={{ marginTop: 4, fontSize: 24, fontWeight: 700, color: 'var(--ovcp-text)', wordBreak: 'break-word', lineHeight: 1.2 }}>{value}</div>
        <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)', marginTop: 4 }}>{sub}</div>
      </Card>
    </Col>
  )
}