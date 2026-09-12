import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, InputNumber, Select, message, Popconfirm, Drawer, Tabs, Descriptions, Switch, Divider, Alert, Tooltip, Progress } from 'antd'
import { PlusOutlined, ReloadOutlined, EditOutlined, DeploymentUnitOutlined, RocketOutlined, DeleteOutlined, PoweroffOutlined, CaretRightOutlined, StopOutlined, CloudServerOutlined, ApartmentOutlined, GlobalOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Vdc {
  id: string
  name: string
  description: string
  tenant: string
  datacenter: string
  cluster: string
  cpuCores: number
  memoryBytes: number
  storageBytes: number
  status: string
}

interface VdcProject {
  project: string
  status: string
  name?: string
  description?: string
  config?: Record<string, string>
  incusError?: string
}

interface ProjectNetwork {
  id: string
  name: string
  type: string
  cidr: string
  gateway: string
  dns: string
  dhcp: boolean
  nat: boolean
  status: string
  project: string
}

interface ProjectInstance {
  id: string
  name: string
  status: string
  type: string
  cpu: number
  memory: number
  ip: string
  project: string
}

interface Image {
  id: string
  fingerprint: string
  name: string
  type: string
  description: string
}

const statusColors: Record<string, string> = {
  active: 'success',
  degraded: 'warning',
  suspended: 'default',
  error: 'error',
}

const instStatusColors: Record<string, string> = {
  running: 'success',
  stopped: 'default',
  starting: 'processing',
  stopping: 'processing',
  error: 'error',
}

const netStatusColors: Record<string, string> = { created: 'success', pending: 'processing', error: 'error' }
const netTypeColors: Record<string, string> = { bridge: 'blue', ovn: 'purple', physical: 'geekblue', loopback: 'default' }

interface VdcUsage {
  provisioned: boolean
  containers: number
  vms: number
  cpu: { allocated: number; used: number }
  memory: { allocated: number; used: number }
  storage: { allocated: number; used: number; volumes: number }
  networks: { allocated: number; used: number }
}

function fmtGiB(bytes: number): string {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GiB`
}

function pct(used: number, allocated: number): number {
  if (allocated <= 0) return 0
  return Math.min(100, Math.round((used / allocated) * 100))
}

export function Vdcs() {
  const queryClient = useQueryClient()
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Vdc | null>(null)
  const [manageVdc, setManageVdc] = useState<Vdc | null>(null)
  const [netModalOpen, setNetModalOpen] = useState(false)
  const [instModalOpen, setInstModalOpen] = useState(false)
  const [form] = Form.useForm()
  const [netForm] = Form.useForm()
  const [instForm] = Form.useForm()

  const { data, isLoading, error } = useQuery<Vdc[]>({
    queryKey: ['vdcs'],
    queryFn: async () => {
      const response = await api.get('/vdcs')
      return (response.data?.data ?? []) as Vdc[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['vdcs'] })

  const { data: zones } = useQuery<string[]>({
    queryKey: ['zone-options'],
    queryFn: async () => {
      const response = await api.get('/zones')
      return ((response.data?.data ?? []) as any[]).map((z) => z.name)
    },
  })

  const { data: clusters } = useQuery<string[]>({
    queryKey: ['cluster-options'],
    queryFn: async () => {
      const response = await api.get('/clusters')
      return ((response.data?.data ?? []) as any[]).map((c) => c.name)
    },
  })

  const project = useQuery<VdcProject | null>({
    queryKey: ['vdc-project', manageVdc?.id],
    queryFn: async () => {
      const response = await api.get(`/vdcs/${manageVdc!.id}/project`)
      return response.data as VdcProject
    },
    enabled: !!manageVdc,
    refetchInterval: manageVdc ? 15000 : false,
  })

  const projectNetworks = useQuery<ProjectNetwork[]>({
    queryKey: ['vdc-networks', manageVdc?.id],
    queryFn: async () => {
      const response = await api.get(`/vdcs/${manageVdc!.id}/project/networks`)
      return (response.data?.data ?? []) as ProjectNetwork[]
    },
    enabled: !!manageVdc,
    refetchInterval: manageVdc ? 15000 : false,
  })

  const projectInstances = useQuery<ProjectInstance[]>({
    queryKey: ['vdc-instances', manageVdc?.id],
    queryFn: async () => {
      const response = await api.get(`/vdcs/${manageVdc!.id}/project/instances`)
      return (response.data?.data ?? []) as ProjectInstance[]
    },
    enabled: !!manageVdc,
    refetchInterval: manageVdc ? 10000 : false,
  })

  const images = useQuery<Image[]>({
    queryKey: ['vdc-images'],
    queryFn: async () => {
      const response = await api.get('/images')
      return (response.data?.data ?? []) as Image[]
    },
    enabled: !!manageVdc,
  })

  const usage = useQuery<VdcUsage>({
    queryKey: ['vdc-usage', manageVdc?.id],
    queryFn: async () => {
      const response = await api.get(`/vdcs/${manageVdc!.id}/usage`)
      return response.data as VdcUsage
    },
    enabled: !!manageVdc,
    refetchInterval: manageVdc ? 10000 : false,
  })

  const saveMutation = useMutation({
    mutationFn: (values: any) =>
      editing ? api.put(`/vdcs/${editing.id}`, values) : api.post('/vdcs', values),
    onSuccess: () => {
      message.success(editing ? 'VDC updated' : 'VDC created')
      setModalOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/vdcs/${id}`),
    onSuccess: () => {
      message.success('VDC deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const provisionMutation = useMutation({
    mutationFn: () => api.post(`/vdcs/${manageVdc!.id}/project`),
    onSuccess: () => {
      message.success('Project provisioned')
      queryClient.invalidateQueries({ queryKey: ['vdc-project', manageVdc?.id] })
      queryClient.invalidateQueries({ queryKey: ['vdc-networks', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Provision failed'),
  })

  const deprovisionMutation = useMutation({
    mutationFn: () => api.delete(`/vdcs/${manageVdc!.id}/project`),
    onSuccess: () => {
      message.success('Project deleted')
      queryClient.invalidateQueries({ queryKey: ['vdc-project', manageVdc?.id] })
      queryClient.invalidateQueries({ queryKey: ['vdc-networks', manageVdc?.id] })
      queryClient.invalidateQueries({ queryKey: ['vdc-instances', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const createNetwork = useMutation({
    mutationFn: (values: any) => api.post(`/vdcs/${manageVdc!.id}/project/networks`, values),
    onSuccess: () => {
      message.success('Network created')
      setNetModalOpen(false)
      netForm.resetFields()
      queryClient.invalidateQueries({ queryKey: ['vdc-networks', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteNetwork = useMutation({
    mutationFn: (name: string) => api.delete(`/vdcs/${manageVdc!.id}/project/networks/${name}`),
    onSuccess: () => {
      message.success('Network deleted')
      queryClient.invalidateQueries({ queryKey: ['vdc-networks', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const lifecycle = useMutation({
    mutationFn: ({ name, op }: { name: string; op: string }) =>
      op === 'delete'
        ? api.delete(`/vdcs/${manageVdc!.id}/project/instances/${name}`)
        : api.post(`/vdcs/${manageVdc!.id}/project/instances/${name}/${op}`),
    onSuccess: () => {
      message.success('Operation requested')
      queryClient.invalidateQueries({ queryKey: ['vdc-instances', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Operation failed'),
  })

  const routerMutation = useMutation({
    mutationFn: () => api.post(`/vdcs/${manageVdc!.id}/router`),
    onSuccess: (resp: any) => {
      message.success(resp?.data?.message ?? 'RT router ready')
      queryClient.invalidateQueries({ queryKey: ['vdc-instances', manageVdc?.id] })
      queryClient.invalidateQueries({ queryKey: ['vdc-usage', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Router creation failed'),
  })

  const createInstance = useMutation({
    mutationFn: (values: any) =>
      api.post(`/vdcs/${manageVdc!.id}/project/instances`, {
        name: values.name,
        type: values.type,
        image: values.image,
        network: values.network,
        cpu: values.cpu,
        memory: values.memory ? `${values.memory}MiB` : undefined,
        disk: values.disk,
      }),
    onSuccess: () => {
      message.success('Instance created')
      setInstModalOpen(false)
      instForm.resetFields()
      queryClient.invalidateQueries({ queryKey: ['vdc-instances', manageVdc?.id] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const openCreate = () => {
    setEditing(null)
    form.resetFields()
    setModalOpen(true)
  }

  const openEdit = (record: Vdc) => {
    setEditing(record)
    form.setFieldsValue({
      name: record.name,
      description: record.description,
      tenant: record.tenant,
      datacenter: record.datacenter,
      cluster: record.cluster,
      cpuCores: record.cpuCores,
      memoryBytes: record.memoryBytes ? Math.round(record.memoryBytes / 1024 / 1024 / 1024) : undefined,
      storageBytes: record.storageBytes ? Math.round(record.storageBytes / 1024 / 1024 / 1024) : undefined,
    })
    setModalOpen(true)
  }

  const openManage = (record: Vdc) => {
    setManageVdc(record)
    netForm.resetFields()
    instForm.resetFields()
  }

  const imageOptions = (images.data ?? [])
    .filter((img) => img.name && img.name !== img.id)
    .map((img) => ({
      value: img.name,
      label: `${img.name} (${img.type === 'virtual-machine' ? 'VM' : 'container'})`,
    }))

  const networkOptions = (projectNetworks.data ?? [])
    .filter((n) => n.type === 'bridge' && n.status === 'created')
    .map((n) => ({ value: n.name, label: n.name }))

  const columns: ColumnType<Vdc>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150 },
    { title: 'Datacenter', dataIndex: 'datacenter', key: 'datacenter', width: 130 },
    { title: 'Cluster', dataIndex: 'cluster', key: 'cluster', width: 120 },
    { title: 'Tenant', dataIndex: 'tenant', key: 'tenant', width: 130 },
    { title: 'CPU', dataIndex: 'cpuCores', key: 'cpuCores', width: 80, render: (c: number) => `${c} cores` },
    { title: 'Memory', dataIndex: 'memoryBytes', key: 'memoryBytes', width: 100, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
    { title: 'Storage', dataIndex: 'storageBytes', key: 'storageBytes', width: 100, render: (b: number) => `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag> },
    {
      title: 'Actions',
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space>
          <Button size="small" type="link" icon={<DeploymentUnitOutlined />} onClick={() => openManage(record)}>Manage</Button>
          <Button size="small" type="link" icon={<EditOutlined />} onClick={() => openEdit(record)}>Edit</Button>
          <Popconfirm title="Delete VDC?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger>Delete</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const networkColumns: ColumnType<ProjectNetwork>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150, render: (n: string) => <b>{n || '—'}</b> },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 90, render: (t: string) => <Tag color={netTypeColors[t] || 'default'}>{t || '—'}</Tag> },
    { title: 'CIDR', dataIndex: 'cidr', key: 'cidr', width: 140, render: (v: string) => v || '—' },
    { title: 'Gateway', dataIndex: 'gateway', key: 'gateway', width: 130, render: (v: string) => v || '—' },
    { title: 'DNS', dataIndex: 'dns', key: 'dns', width: 120, render: (v: string) => v || '—' },
    { title: 'DHCP', dataIndex: 'dhcp', key: 'dhcp', width: 70, render: (v: boolean) => (v ? <Tag color="green">ON</Tag> : <Tag>OFF</Tag>) },
    { title: 'NAT', dataIndex: 'nat', key: 'nat', width: 70, render: (v: boolean) => (v ? <Tag color="green">ON</Tag> : <Tag>OFF</Tag>) },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 90, render: (s: string) => <Tag color={netStatusColors[s] || 'default'}>{s || '—'}</Tag> },
    {
      title: 'Actions', key: 'actions', width: 110,
      render: (_, record) => record.name ? (
        <Popconfirm title="Delete this network?" onConfirm={() => deleteNetwork.mutate(record.name)}>
          <Button size="small" type="default" danger icon={<DeleteOutlined />}>Delete</Button>
        </Popconfirm>
      ) : <span style={{ color: '#888' }}>—</span>,
    },
  ]

  const instanceColumns: ColumnType<ProjectInstance>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150, render: (n: string) => <b>{n || '—'}</b> },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={instStatusColors[s] || 'default'}>{s || '—'}</Tag> },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 100, render: (t: string) => t === 'virtual-machine' ? <Tag color="purple">VM</Tag> : <Tag color="green">LXC</Tag> },
    { title: 'CPU', dataIndex: 'cpu', key: 'cpu', width: 70, render: (c: number) => `${c} vCPU` },
    { title: 'Memory', dataIndex: 'memory', key: 'memory', width: 100, render: (m: number) => m > 0 ? `${(m / 1024 / 1024).toFixed(0)} MiB` : '—' },
    { title: 'IP', dataIndex: 'ip', key: 'ip', width: 130, render: (v: string) => v || '—' },
    {
      title: 'Actions', key: 'actions', width: 250,
      render: (_, record) => record.name ? (
        <Space size={4}>
          {record.status !== 'running' && (
            <Tooltip title="Start">
              <Button size="small" type="link" icon={<CaretRightOutlined />} onClick={() => lifecycle.mutate({ name: record.name, op: 'start' })} />
            </Tooltip>
          )}
          {record.status === 'running' && (
            <>
              <Tooltip title="Stop">
                <Button size="small" type="link" icon={<StopOutlined />} onClick={() => lifecycle.mutate({ name: record.name, op: 'stop' })} />
              </Tooltip>
              <Tooltip title="Restart">
                <Button size="small" type="link" icon={<ReloadOutlined />} onClick={() => lifecycle.mutate({ name: record.name, op: 'restart' })} />
              </Tooltip>
            </>
          )}
          <Popconfirm title="Delete this instance?" onConfirm={() => lifecycle.mutate({ name: record.name, op: 'delete' })}>
            <Button size="small" type="default" danger icon={<DeleteOutlined />}>Delete</Button>
          </Popconfirm>
        </Space>
      ) : <span style={{ color: '#888' }}>—</span>,
    },
  ]

  const provisioned = project.data?.status === 'provisioned'
  const rtInstance = (projectInstances.data ?? []).find((i) => (i.name || '').startsWith('rt-'))
  const us = usage.data

  return (
    <div>
      <PageHeader
        title="Virtual Data Centers"
        subtitle="Resource pools and quotas per tenant"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openCreate}>Add VDC</Button>
          </Space>
        }
      />
      <Card>
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /vdcs endpoint is not implemented yet (NOT_IMPLEMENTED)." />
            ) : (
              <EmptyState title="No VDCs" description="Virtual Data Centers will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit VDC' : 'Add VDC'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={() => form.submit()}
        confirmLoading={saveMutation.isPending}
        okText={editing ? 'Save' : 'Create'}
      >
        <Form form={form} layout="vertical" onFinish={(values) => saveMutation.mutate({
          ...values,
          memoryBytes: values.memoryBytes ? values.memoryBytes * 1024 * 1024 * 1024 : 0,
          storageBytes: values.storageBytes ? values.storageBytes * 1024 * 1024 * 1024 : 0,
        })}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. vdc-prod" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Description" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="datacenter" label="Datacenter" style={{ flex: 1 }}>
              <Select allowClear showSearch placeholder="Select zone" options={(zones ?? []).map((z) => ({ label: z, value: z }))} />
            </Form.Item>
            <Form.Item name="cluster" label="Cluster" style={{ flex: 1 }}>
              <Select allowClear showSearch placeholder="Select cluster" options={(clusters ?? []).map((c) => ({ label: c, value: c }))} />
            </Form.Item>
            <Form.Item name="tenant" label="Tenant" style={{ flex: 1 }}>
              <Input placeholder="e.g. tenant-a" />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="cpuCores" label="CPU cores" style={{ flex: 1 }}>
              <InputNumber min={0} placeholder="4" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="memoryBytes" label="Memory (GiB)" style={{ flex: 1 }}>
              <InputNumber min={0} placeholder="16" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="storageBytes" label="Storage (GiB)" style={{ flex: 1 }}>
              <InputNumber min={0} placeholder="100" style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Drawer
        title={<Space><ApartmentOutlined /> {manageVdc?.name} — Project Resources</Space>}
        open={!!manageVdc}
        onClose={() => setManageVdc(null)}
        width={980}
      >
        {manageVdc && (
          <>
            <Descriptions bordered size="small" column={2} style={{ marginBottom: 12 }}>
              <Descriptions.Item label="Project">{project.data?.project || '—'}</Descriptions.Item>
              <Descriptions.Item label="Status">
                {project.data?.status ? (
                  <Tag color={provisioned ? 'success' : 'warning'}>{project.data.status}</Tag>
                ) : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Shared images">
                {project.data?.config ? (
                  project.data.config['features.images'] === 'false' ? 'yes (host images)' : 'no'
                ) : '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Storage volumes">
                {project.data?.config ? (
                  project.data.config['features.storage.volumes'] === 'true' ? 'isolated per VDC' : 'no'
                ) : '—'}
              </Descriptions.Item>
            </Descriptions>
            {project.data?.incusError && (
              <Alert type="error" showIcon message={project.data.incusError} style={{ marginBottom: 12 }} />
            )}
            <Space style={{ marginBottom: 16 }}>
              {!provisioned ? (
                <Button type="primary" icon={<RocketOutlined />} loading={provisionMutation.isPending} onClick={() => provisionMutation.mutate()}>
                  Provision project
                </Button>
              ) : (
                <Popconfirm
                  title="Delete this Incus project?"
                  description="Networks and instances in it will be removed."
                  onConfirm={() => deprovisionMutation.mutate()}
                >
                  <Button type="default" danger icon={<PoweroffOutlined />} loading={deprovisionMutation.isPending}>
                    Remove project
                  </Button>
                </Popconfirm>
              )}
            </Space>

            {provisioned && us && (
              <>
                <Card
                  size="small"
                  title={<Space><GlobalOutlined /> Quotas &amp; usage</Space>}
                  style={{ marginBottom: 16 }}
                >
                  <Space direction="vertical" style={{ width: '100%' }} size={10}>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ovcp-text-secondary)', marginBottom: 2 }}>
                        <span>CPU cores — {us.cpu.used} / {us.cpu.allocated}</span>
                        <span>{pct(us.cpu.used, us.cpu.allocated)}%</span>
                      </div>
                      <Progress percent={pct(us.cpu.used, us.cpu.allocated)} size="small" status={pct(us.cpu.used, us.cpu.allocated) >= 90 ? 'exception' : 'normal'} strokeColor="var(--ovcp-primary)" />
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ovcp-text-secondary)', marginBottom: 2 }}>
                        <span>Memory — {fmtGiB(us.memory.used)} / {fmtGiB(us.memory.allocated)}</span>
                        <span>{pct(us.memory.used, us.memory.allocated)}%</span>
                      </div>
                      <Progress percent={pct(us.memory.used, us.memory.allocated)} size="small" status={pct(us.memory.used, us.memory.allocated) >= 90 ? 'exception' : 'normal'} strokeColor="var(--ovcp-info)" />
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ovcp-text-secondary)', marginBottom: 2 }}>
                        <span>Storage volumes — {us.storage.volumes} vols · {fmtGiB(us.storage.used)} / {fmtGiB(us.storage.allocated)}</span>
                        <span>{pct(us.storage.used, us.storage.allocated)}%</span>
                      </div>
                      <Progress percent={pct(us.storage.used, us.storage.allocated)} size="small" status={pct(us.storage.used, us.storage.allocated) >= 90 ? 'exception' : 'normal'} strokeColor="var(--ovcp-warning)" />
                    </div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ovcp-text-secondary)', marginBottom: 2 }}>
                        <span>Virtual networks — {us.networks.used} / {us.networks.allocated}</span>
                        <span>{pct(us.networks.used, us.networks.allocated)}%</span>
                      </div>
                      <Progress percent={pct(us.networks.used, us.networks.allocated)} size="small" status={pct(us.networks.used, us.networks.allocated) >= 90 ? 'exception' : 'normal'} strokeColor="var(--ovcp-success)" />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
                      Workloads: <Tag color="green">{us.containers} LXC</Tag><Tag color="purple">{us.vms} VM</Tag>
                    </div>
                  </Space>
                </Card>

                <Card
                  size="small"
                  title="RT — Virtual Router (FRR edge)"
                  style={{ marginBottom: 16 }}
                  extra={<Tag color={rtInstance ? (rtInstance.status === 'running' ? 'success' : 'warning') : 'default'}>{rtInstance ? rtInstance.status : 'not provisioned'}</Tag>}
                >
                  {rtInstance ? (
                    <Space direction="vertical" size={4}>
                      <span>
                        <b>{rtInstance.name}</b> — handles routing/NAT for the VDC virtual networks via FRR.
                      </span>
                      {rtInstance.ip && <span style={{ color: 'var(--ovcp-text-secondary)' }}>Management IP: {rtInstance.ip}</span>}
                    </Space>
                  ) : (
                    <Space direction="vertical" size={8}>
                      <Alert
                        type="info"
                        showIcon
                        message="This VDC is isolated from the host's physical networks."
                        description="Tenants only ever see this virtual router and their own virtual networks. Provision the RT router to give the VDC external connectivity (proxy/NAT through FRR)."
                      />
                      <Button type="primary" size="small" icon={<GlobalOutlined />} loading={routerMutation.isPending} onClick={() => routerMutation.mutate()}>
                        Provision RT Router
                      </Button>
                    </Space>
                  )}
                </Card>
              </>
            )}

            <Tabs
              defaultActiveKey="instances"
              items={[
                {
                  key: 'instances',
                  label: <Space><CloudServerOutlined /> Instances ({projectInstances.data?.length ?? 0})</Space>,
                  children: (
                    <>
                      <Table
                        columns={instanceColumns}
                        dataSource={projectInstances.data ?? []}
                        loading={projectInstances.isLoading}
                        rowKey="id"
                        size="small"
                        pagination={{ pageSize: 10 }}
                        locale={{ emptyText: <EmptyState title="No instances" description="Provision the project and create a VM or LXC inside it." /> }}
                      />
                      <Divider style={{ margin: '12px 0' }} />
                      <Button type="primary" icon={<PlusOutlined />} disabled={!provisioned} onClick={() => { instForm.resetFields(); setInstModalOpen(true) }}>
                        Create Instance
                      </Button>
                    </>
                  ),
                },
                {
                  key: 'networks',
                  label: <Space><ApartmentOutlined /> Virtual Networks ({projectNetworks.data?.length ?? 0})</Space>,
                  children: (
                    <>
                      <Table
                        columns={networkColumns}
                        dataSource={projectNetworks.data ?? []}
                        loading={projectNetworks.isLoading}
                        rowKey="id"
                        size="small"
                        pagination={{ pageSize: 10 }}
                        locale={{ emptyText: <EmptyState title="No virtual networks" description="Provision the project and create a virtual network for its instances." /> }}
                      />
                      <Divider style={{ margin: '12px 0' }} />
                      <Alert
                        type="info"
                        showIcon
                        message="Isolated virtual networks — physical networks are never exposed to this tenant"
                        description="These networks are isolated within the VDC project and provide their own L3 subnet, gateway and DHCP. External connectivity is handled exclusively by the RT router."
                        style={{ marginBottom: 12 }}
                      />
                      <Button type="primary" icon={<PlusOutlined />} disabled={!provisioned} onClick={() => { netForm.resetFields(); setNetModalOpen(true) }}>
                        Create Virtual Network
                      </Button>
                    </>
                  ),
                },
              ]}
            />
          </>
        )}
      </Drawer>

      <Modal
        title={`Create Virtual Network — ${manageVdc?.name ?? ''}`}
        open={netModalOpen}
        onCancel={() => setNetModalOpen(false)}
        onOk={() => netForm.submit()}
        confirmLoading={createNetwork.isPending}
        okText="Create"
        width={560}
      >
        <Form form={netForm} layout="vertical" onFinish={(values) => createNetwork.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a network name' }]}>
            <Input placeholder="e.g. vdc-net-1" />
          </Form.Item>
          <Form.Item name="ipv4Address" label="IPv4 subnet (L3 + gateway + DHCP)">
            <Input placeholder="e.g. 10.88.1.1/24" />
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="ipv4Gateway" label="IPv4 gateway">
              <Input placeholder="e.g. 10.88.1.1" style={{ width: 220 }} />
            </Form.Item>
            <Form.Item name="dns" label="DNS nameservers">
              <Input placeholder="e.g. 1.1.1.1, 8.8.8.8" style={{ width: 220 }} />
            </Form.Item>
          </Space>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="ipv4DhcpStart" label="DHCP start">
              <Input placeholder="e.g. 10.88.1.100" style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="ipv4DhcpEnd" label="DHCP end">
              <Input placeholder="e.g. 10.88.1.200" style={{ width: 180 }} />
            </Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="ipv4Nat" label="NAT (internet)" valuePropName="checked" initialValue={true}>
              <Switch />
            </Form.Item>
            <Form.Item name="ipv4Dhcp" label="DHCP" valuePropName="checked" initialValue={true}>
              <Switch />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={`Create Instance — ${manageVdc?.name ?? ''}`}
        open={instModalOpen}
        onCancel={() => setInstModalOpen(false)}
        onOk={() => instForm.submit()}
        confirmLoading={createInstance.isPending}
        okText="Create"
        width={560}
      >
        <Form form={instForm} layout="vertical" onFinish={(values) => createInstance.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter an instance name' }]}>
            <Input placeholder="e.g. vg009-web" />
          </Form.Item>
          <Form.Item name="image" label="Image" rules={[{ required: true, message: 'Select an image' }]}>
            <Select
              placeholder="Image"
              loading={images.isLoading}
              options={imageOptions}
              showSearch
              optionFilterProp="label"
            />
          </Form.Item>
          <Form.Item name="network" label="Network">
            <Select placeholder="Network" options={networkOptions} allowClear />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="type" label="Type" initialValue="container" style={{ flex: 1 }}>
              <Select options={[{ value: 'container', label: 'Container (LXC)' }, { value: 'virtual-machine', label: 'Virtual Machine (VM)' }]} />
            </Form.Item>
            <Form.Item name="cpu" label="vCPU" style={{ flex: 1 }}>
              <InputNumber min={1} placeholder="1" style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="memory" label="Memory (MiB)" style={{ flex: 1 }}>
              <InputNumber min={64} placeholder="512" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="disk" label="Disk (GiB)" style={{ flex: 1 }}>
              <InputNumber min={1} placeholder="10" style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </div>
  )
}