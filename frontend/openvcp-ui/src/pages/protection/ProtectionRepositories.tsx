import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Select, Progress, Tooltip, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, DeleteOutlined, EditOutlined, DatabaseOutlined, FolderOpenOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { EmptyState } from '../../components/EmptyState'
import { PageHeader } from '../../components/PageHeader'
import { api } from '../../services/api'
import { formatBytes } from '../../services/backup'

interface StoreInfo {
  id: string
  name: string
  path: string
  type: string
  status: string
  capacity: number
  freeSpace: number
  archives: number
  backupBytes: number
}

interface StoragePool {
  id: string
  name: string
  driver: string
  type: string
  status: string
  source?: string
  description?: string
  cluster?: string
  zone?: string
  totalBytes: number
  usedBytes: number
}

interface Volume {
  id: string
  name: string
  pool: string
  type: string
  size?: string
  usedBy?: string[]
}

const driverTagColor: Record<string, string> = {
  dir: 'default',
  zfs: 'cyan',
  ceph: 'orange',
  cephfs: 'orange',
  nfs: 'purple',
}

export function ProtectionRepositories() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<StoragePool | null>(null)
  const [volumesOf, setVolumesOf] = useState<StoragePool | null>(null)

  const { data: storeData, isLoading: storeLoading } = useQuery<StoreInfo[]>({
    queryKey: ['backup-repositories'],
    queryFn: () => api.get('/backup/repositories').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const { data: pools, isLoading: poolsLoading } = useQuery<StoragePool[]>({
    queryKey: ['storage-pools'],
    queryFn: () => api.get('/storage-pools').then((r) => r.data?.data ?? []),
    refetchInterval: 30000,
  })

  const { data: zones } = useQuery<string[]>({
    queryKey: ['zone-options'],
    queryFn: () =>
      api.get('/zones').then((r) => {
        const list = r.data?.data ?? (Array.isArray(r.data) ? r.data : [])
        return list.map((z: any) => (typeof z === 'string' ? z : z.name))
      }),
    retry: false,
  })

  const { data: clusters } = useQuery<string[]>({
    queryKey: ['cluster-options'],
    queryFn: () =>
      api.get('/clusters').then((r) => {
        const list = r.data?.data ?? (Array.isArray(r.data) ? r.data : [])
        return list.map((c: any) => (typeof c === 'string' ? c : c.name))
      }),
    retry: false,
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['backup-repositories'] })
    queryClient.invalidateQueries({ queryKey: ['storage-pools'] })
  }

  const createPool = useMutation({
    mutationFn: (values: any) => api.post('/storage-pools', values),
    onSuccess: () => {
      message.success('Storage pool created')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const updatePool = useMutation({
    mutationFn: ({ name, values }: { name: string; values: any }) => api.put(`/storage-pools/${name}`, values),
    onSuccess: () => {
      message.success('Storage pool updated')
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const deletePool = useMutation({
    mutationFn: (name: string) => api.delete(`/storage-pools/${name}`),
    onSuccess: () => {
      message.success('Storage pool deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const [form] = Form.useForm()
  const createDriver: string | undefined = Form.useWatch('driver', form)

  const openEdit = (pool: StoragePool) => {
    setEditing(pool)
    form.setFieldsValue({
      name: pool.name,
      driver: pool.driver,
      source: pool.source,
      nfsServer: pool.source,
      nfsShare: pool.source,
      description: pool.description,
      cluster: pool.cluster,
      zone: pool.zone,
    })
    setCreateOpen(true)
  }

  const columns: ColumnType<StoragePool>[] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      width: 170,
      render: (v: string) => (
        <Space size={6}>
          <DatabaseOutlined style={{ color: 'var(--ovcp-primary)' }} />
          <span style={{ fontWeight: 600 }}>{v}</span>
        </Space>
      ),
    },
    {
      title: 'Driver',
      dataIndex: 'driver',
      key: 'driver',
      width: 90,
      render: (d: string) => <Tag color={driverTagColor[d] || 'default'}>{d}</Tag>,
    },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 100, render: (t: string) => t || '—' },
    {
      title: 'Source',
      dataIndex: 'source',
      key: 'source',
      width: 200,
      render: (v?: string) => v || '—',
    },
    {
      title: 'Capacity',
      dataIndex: 'totalBytes',
      key: 'capacity',
      width: 150,
      render: (v: number, r) => (
        <Tooltip title={`${formatBytes(r.usedBytes)} used of ${formatBytes(v)}`}>
          <div>
            <div style={{ fontSize: 12 }}>{formatBytes(v)}</div>
            <Progress
              percent={v > 0 ? Math.min(100, Math.round((r.usedBytes / v) * 100)) : 0}
              size="small"
              strokeColor="var(--ovcp-info)"
              trailColor="var(--ovcp-border)"
              format={() => formatBytes(r.usedBytes)}
            />
          </div>
        </Tooltip>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (s: string) => <Tag color={s === 'created' || s === 'online' ? 'success' : 'warning'}>{s}</Tag>,
    },
    {
      title: 'Cluster / Zone',
      key: 'cluster',
      width: 130,
      render: (_, r) => (
        <Space size={4}>
          {r.cluster && <Tag>{r.cluster}</Tag>}
          {r.zone && <Tag color="cyan">{r.zone}</Tag>}
        </Space>
      ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space>
          <Button size="small" icon={<FolderOpenOutlined />} onClick={() => setVolumesOf(record)}>
            Volumes
          </Button>
          <Button size="small" icon={<EditOutlined />} onClick={() => openEdit(record)}>
            Edit
          </Button>
          <Popconfirm
            title="Delete this storage pool?"
            description={`Pool "${record.name}" and all its volumes will be removed.`}
            onConfirm={() => deletePool.mutate(record.name)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div>
      <PageHeader
        title="Repositories"
        subtitle="Backup destination — the local store plus Infrastructure storage pools"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => { setEditing(null); form.resetFields(); setCreateOpen(true); }}>
              New Repository
            </Button>
          </Space>
        }
      />

      {storeData && storeData.length > 0 && (
        <Card size="small" title={
          <Space size={8}>
            <FolderOpenOutlined style={{ color: 'var(--ovcp-primary)' }} />
            <span>OpenVCP Backup Store</span>
          </Space>
        } style={{ marginBottom: 12 }}>
          {storeData.map((s) => {
            const used = s.capacity - s.freeSpace
            const pct = s.capacity > 0 ? Math.min(100, Math.round((used / s.capacity) * 100)) : 0
            return (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 90, flexShrink: 0 }}>
                  <Progress type="circle" size={84} percent={pct} strokeColor="var(--ovcp-success)" trailColor="var(--ovcp-border)" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ fontWeight: 600 }}>{s.name}</span>
                    <Tag color={s.status === 'online' ? 'success' : 'error'}>{s.status}</Tag>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>{s.path}</div>
                  <RowSpace />
                  <div style={{ display: 'flex', gap: 24, marginTop: 6 }}>
                    <Metric label="Capacity" value={formatBytes(s.capacity)} />
                    <Metric label="Used" value={formatBytes(used)} />
                    <Metric label="Free" value={formatBytes(s.freeSpace)} />
                    <Metric label="Archives" value={String(s.archives)} />
                    <Metric label="Backup bytes" value={formatBytes(s.backupBytes)} />
                  </div>
                </div>
              </div>
            )
          })}
        </Card>
      )}

      <Card size="small" title="Storage Pools (Infrastructure · Storage)">
        <Table
          columns={columns}
          dataSource={pools ?? []}
          loading={poolsLoading || storeLoading}
          rowKey="id"
          size="small"
          pagination={false}
          locale={{
            emptyText: (
              <EmptyState
                title="No storage pools"
                description="Create a storage pool to use as backup destination. Backups are stored on the local store and can also target any pool here."
              />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? `Edit Pool — ${editing.name}` : 'New Repository (Storage Pool)'}
        open={createOpen}
        onCancel={() => { setCreateOpen(false); setEditing(null); form.resetFields() }}
        onOk={() => form.submit()}
        confirmLoading={editing ? updatePool.isPending : createPool.isPending}
        okText={editing ? 'Save' : 'Create'}
        width={620}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) =>
            editing
              ? updatePool.mutate({ name: editing.name, values: { description: values.description, cluster: values.cluster, zone: values.zone } })
              : createPool.mutate(values)
          }
        >
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a pool name' }]}>
            <Input placeholder="e.g. backup-pool-01" disabled={!!editing} />
          </Form.Item>
          {!editing && (
            <>
              <Form.Item name="driver" label="Driver" initialValue="dir">
                <Select options={[
                  { label: 'dir (local)', value: 'dir' },
                  { label: 'ZFS (local)', value: 'zfs' },
                  { label: 'CEPH (distributed)', value: 'ceph' },
                  { label: 'NFS (distributed)', value: 'nfs' },
                ]} />
              </Form.Item>
              {(createDriver === 'nfs') && (
                <Space size={12} style={{ display: 'flex' }}>
                  <Form.Item name="nfsServer" label="NFS server" rules={[{ required: true, message: 'NFS server is required' }]} style={{ flex: 1 }}>
                    <Input placeholder="10.0.0.10" />
                  </Form.Item>
                  <Form.Item name="nfsShare" label="Share" rules={[{ required: true, message: 'Share is required' }]} style={{ flex: 1 }}>
                    <Input placeholder="/export/backup" />
                  </Form.Item>
                </Space>
              )}
              {(createDriver === 'dir' || createDriver === 'zfs' || createDriver === 'ceph') && (
                <Form.Item name="source" label={createDriver === 'zfs' ? 'ZFS source (optional)' : 'Source path (optional)'}>
                  <Input placeholder={createDriver === 'ceph' ? 'e.g. pool=ceph-name' : '/var/lib/openvcp/storage-pools'} />
                </Form.Item>
              )}
            </>
          )}
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="cluster" label="Cluster" style={{ flex: 1 }}>
              <Select allowClear placeholder="Associate with cluster" options={(clusters ?? []).map((c) => ({ label: c, value: c }))} />
            </Form.Item>
            <Form.Item name="zone" label="Zone" style={{ flex: 1 }}>
              <Select allowClear placeholder="Associate with zone" options={(zones ?? []).map((z) => ({ label: z, value: z }))} />
            </Form.Item>
          </Space>
          <Form.Item name="description" label="Description">
            <Input.TextArea rows={2} placeholder="Purpose of this repository" />
          </Form.Item>
        </Form>
      </Modal>

      <VolumesModal pool={volumesOf} onClose={() => setVolumesOf(null)} onChanged={() => invalidate()} />
    </div>
  )
}

function RowSpace() {
  return <div style={{ height: 4 }} />
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--ovcp-text-tertiary)' }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  )
}

function VolumesModal({ pool, onClose, onChanged }: { pool: StoragePool | null; onClose: () => void; onChanged: () => void }) {
  const [createOpen, setCreateOpen] = useState(false)
  const [form] = Form.useForm()

  const { data: volumes, isLoading } = useQuery<Volume[]>({
    queryKey: ['pool-volumes', pool?.name],
    queryFn: () => api.get(`/storage-pools/${pool!.name}/volumes`).then((r) => r.data?.data ?? []),
    enabled: !!pool,
    refetchInterval: 30000,
  })

  const createVolume = useMutation({
    mutationFn: (values: any) => api.post(`/storage-pools/${pool!.name}/volumes`, values),
    onSuccess: () => {
      message.success('Volume created')
      setCreateOpen(false)
      form.resetFields()
      onChanged()
      // keep volumes view fresh
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteVolume = useMutation({
    mutationFn: (name: string) => api.delete(`/storage-pools/${pool!.name}/volumes/${name}`),
    onSuccess: () => message.success('Volume deleted'),
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  return (
    <Modal
      title={`Volumes — ${pool?.name ?? ''}`}
      open={!!pool}
      onCancel={onClose}
      footer={<Button size="small" onClick={onClose}>Close</Button>}
      width={720}
    >
      <div style={{ marginBottom: 12 }}>
        <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>New Volume</Button>
      </div>
      <Table
        size="small"
        rowKey="id"
        loading={isLoading}
        dataSource={volumes ?? []}
        pagination={false}
        locale={{ emptyText: <EmptyState title="No volumes" description="Create a volume on this pool." /> }}
        columns={[
          { title: 'Name', dataIndex: 'name', key: 'name' },
          { title: 'Type', dataIndex: 'type', key: 'type' },
          { title: 'Size', dataIndex: 'size', key: 'size', render: (v?: string) => v || '—' },
          { title: 'Used by', dataIndex: 'usedBy', key: 'usedBy', render: (v?: string[]) => (v && v.length ? v.join(', ') : '—') },
          {
            title: '',
            key: 'actions',
            width: 70,
            render: (_, r) => (
              <Popconfirm title="Delete volume?" onConfirm={() => deleteVolume.mutate(r.name)}>
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            ),
          },
        ]}
      />
      <Modal
        title="New Volume"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={createVolume.isPending}
        okText="Create"
        width={420}
        destroyOnClose
      >
        <Form form={form} layout="vertical" onFinish={(values) => createVolume.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a volume name' }]}>
            <Input placeholder="volume-01" />
          </Form.Item>
          <Form.Item name="size" label="Size (GiB)" initialValue={10} rules={[{ required: true, message: 'Enter size' }]}>
            <Input type="number" min={1} />
          </Form.Item>
        </Form>
      </Modal>
    </Modal>
  )
}