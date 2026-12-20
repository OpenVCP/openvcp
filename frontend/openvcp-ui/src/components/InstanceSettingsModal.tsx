import { useEffect } from 'react'
import {
  Modal, Form, Input, InputNumber, Select, Switch, Button,
  Row, Col, Typography, message,
} from 'antd'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api'

interface InstanceSettingsModalProps {
  name: string
  onClose: () => void
}

interface PoolItem {
  name: string
  driver: string
}
interface NetworkItem {
  id: string
  name: string
  type: string
}
interface ProfileItem {
  name: string
}

interface InstanceDetail {
  id: string
  name: string
  type: string
  status: string
  cpu: string
  memory: string
  description: string
  profiles: string[]
  config: Record<string, string>
  devices: Record<string, Record<string, string>>
}

function parseMemory(s?: string): number | undefined {
  if (!s) return undefined
  const n = parseFloat(s)
  return Number.isFinite(n) ? n : undefined
}

function envFromConfig(config?: Record<string, string>): { key: string; value: string }[] {
  if (!config) return []
  return Object.entries(config)
    .filter(([k]) => k.startsWith('environment.'))
    .map(([k, v]) => ({ key: k.slice('environment.'.length), value: v }))
}

export function InstanceSettingsModal({ name, onClose }: InstanceSettingsModalProps) {
  const [form] = Form.useForm()
  const queryClient = useQueryClient()

  const { data: detail, isLoading } = useQuery<InstanceDetail>({
    queryKey: ['instance-config', name],
    queryFn: () => api.get(`/instances/${name}`).then((r) => r.data as InstanceDetail),
    enabled: !!name,
    refetchInterval: 0,
  })

  const { data: pools } = useQuery<PoolItem[]>({
    queryKey: ['storage-pools'],
    queryFn: () => api.get('/storage-pools').then((r) => r.data?.data ?? []),
  })
  const { data: networks } = useQuery<NetworkItem[]>({
    queryKey: ['networks'],
    queryFn: () => api.get('/networks').then((r) => r.data?.data ?? []),
  })
  const { data: profiles } = useQuery<ProfileItem[]>({
    queryKey: ['profiles'],
    queryFn: () => api.get('/profiles').then((r) => r.data?.data ?? []),
  })

  useEffect(() => {
    if (!detail) return
    const cfg = detail.config ?? {}
    const devs = detail.devices ?? {}
    const root = devs['root'] ?? {}
    const eth = devs['eth0'] ?? {}
    form.setFieldsValue({
      description: detail.description,
      profiles: detail.profiles ?? [],
      cpu: cfg['limits.cpu'] ? Number(cfg['limits.cpu']) : undefined,
      cpuQuota: cfg['limits.cpu.allowance']
        ? Number(String(cfg['limits.cpu.allowance']).replace('%', ''))
        : undefined,
      cpuPriority: cfg['limits.cpu.priority'] ? Number(cfg['limits.cpu.priority']) : undefined,
      processes: cfg['limits.processes'] ? Number(cfg['limits.processes']) : undefined,
      memory: parseMemory(cfg['limits.memory']) || parseMemory(detail.memory),
      swap: cfg['limits.memory.swap'] ? cfg['limits.memory.swap'] === 'true' : undefined,
      memoryEnforce: cfg['limits.memory.enforce'] || undefined,
      pool: root['pool'],
      disk: root['size'] ? Number(String(root['size']).replace('GiB', '')) : undefined,
      network: eth['network'],
      ip: eth['ipv4.address'],
      ipv6: eth['ipv6.address'],
      mac: eth['hwaddr'],
      privileged: cfg['security.privileged'] ? cfg['security.privileged'] === 'true' : false,
      nesting: cfg['security.nesting'] ? cfg['security.nesting'] === 'true' : false,
      idmapIsolated: cfg['security.idmap.isolated'] ? cfg['security.idmap.isolated'] === 'true' : false,
      syscallsAllow: cfg['security.syscalls.allow'] || undefined,
      syscallsDeny: cfg['security.syscalls.deny'] || undefined,
      autostart: cfg['boot.autostart'] ? cfg['boot.autostart'] === 'true' : false,
      autostartDelay: cfg['boot.autostart.delay'] ? Number(cfg['boot.autostart.delay']) : undefined,
      autostartPriority: cfg['boot.autostart.priority'] ? Number(cfg['boot.autostart.priority']) : undefined,
      stopPriority: cfg['boot.stop.priority'] ? Number(cfg['boot.stop.priority']) : undefined,
      hostShutdownTimeout: cfg['boot.host_shutdown_timeout'] ? Number(cfg['boot.host_shutdown_timeout']) : undefined,
      environment: envFromConfig(cfg),
      cloudInitUserData: cfg['cloud-init.user-data'] || undefined,
      cloudInitNetworkConfig: cfg['cloud-init.network-config'] || undefined,
      cloudInitVendorData: cfg['cloud-init.vendor-data'] || undefined,
      rawLxc: cfg['raw.lxc'] || undefined,
      rawIdmap: cfg['raw.idmap'] || undefined,
      rawApparmor: cfg['raw.apparmor'] || undefined,
      rawSeccomp: cfg['raw.seccomp'] || undefined,
    })
  }, [detail, form])

  const saveMutation = useMutation({
    mutationFn: (values: Record<string, unknown>) => api.put(`/instances/${name}`, values),
    onSuccess: () => {
      message.success('Settings saved')
      queryClient.invalidateQueries({ queryKey: ['containers'] })
      queryClient.invalidateQueries({ queryKey: ['instance-config', name] })
      onClose()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const onFinish = (values: Record<string, unknown>) => {
    saveMutation.mutate({
      description: values.description,
      profiles: values.profiles ?? [],
      cpu: values.cpu,
      cpuQuota: values.cpuQuota,
      cpuPriority: values.cpuPriority,
      processes: values.processes,
      memory: typeof values.memory === 'number' ? `${values.memory}GiB` : undefined,
      swap: typeof values.swap === 'boolean' ? values.swap : '',
      memoryEnforce: values.memoryEnforce || '',
      pool: values.pool,
      disk: typeof values.disk === 'number' ? values.disk : '',
      network: values.network || '',
      ip: values.ip || '',
      ipv6: values.ipv6 || '',
      mac: values.mac || '',
      privileged: values.privileged,
      nesting: values.nesting,
      idmapIsolated: values.idmapIsolated,
      syscallsAllow: values.syscallsAllow || '',
      syscallsDeny: values.syscallsDeny || '',
      autostart: values.autostart,
      autostartDelay: values.autostartDelay,
      autostartPriority: values.autostartPriority,
      stopPriority: values.stopPriority,
      hostShutdownTimeout: values.hostShutdownTimeout,
      environment: values.environment ?? [],
      cloudInitUserData: values.cloudInitUserData || '',
      cloudInitNetworkConfig: values.cloudInitNetworkConfig || '',
      cloudInitVendorData: values.cloudInitVendorData || '',
      rawLxc: values.rawLxc || '',
      rawIdmap: values.rawIdmap || '',
      rawApparmor: values.rawApparmor || '',
      rawSeccomp: values.rawSeccomp || '',
    })
  }

  const poolOptions = (pools ?? []).map((p) => ({ value: p.name, label: `${p.name} (${p.driver})` }))
  const networkOptions = (networks ?? [])
    .filter((n) => n.type === 'bridge')
    .map((n) => ({ value: n.name, label: n.name }))
  const profileOptions = (profiles ?? []).map((p) => ({ value: p.name, label: p.name }))

  const fields = (
    <Form form={form} layout="vertical" onFinish={onFinish}>
      <Row gutter={16}>
        <Col span={12}>
          <Form.Item name="description" label="Description">
            <Input placeholder="Instance description" />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item name="profiles" label="Profiles">
            <Select mode="multiple" placeholder="Profiles" options={profileOptions} allowClear />
          </Form.Item>
        </Col>
      </Row>

      <Typography.Title level={5}>Compute & Memory</Typography.Title>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="cpu" label="vCPUs"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="cpuQuota" label="CPU quota (%)"><InputNumber min={1} max={1000} style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="cpuPriority" label="CPU priority"><InputNumber min={1} max={100} style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="processes" label="Process limit"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="memory" label="Memory (GiB)"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="swap" label="Swap">
            <Select allowClear options={[{ value: true, label: 'Enabled' }, { value: false, label: 'Disabled' }]} />
          </Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="memoryEnforce" label="Enforce">
            <Select allowClear options={[{ value: 'hard', label: 'Hard' }, { value: 'soft', label: 'Soft' }]} />
          </Form.Item>
        </Col>
      </Row>

      <Typography.Title level={5}>Storage & Network</Typography.Title>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="pool" label="Storage pool"><Select placeholder="Pool" options={poolOptions} showSearch allowClear /></Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="disk" label="Root disk (GiB)"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="network" label="Network"><Select placeholder="Network" options={networkOptions} showSearch allowClear /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="ip" label="Static IPv4"><Input placeholder="10.124.0.50" /></Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="ipv6" label="Static IPv6"><Input /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="mac" label="MAC address"><Input placeholder="00:16:3e:ab:cd:ef" /></Form.Item>
        </Col>
      </Row>

      <Typography.Title level={5}>Security & Startup</Typography.Title>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="privileged" label="Privileged" valuePropName="checked"><Switch /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="nesting" label="Allow nesting" valuePropName="checked"><Switch /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="idmapIsolated" label="Isolated ID map" valuePropName="checked"><Switch /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="autostart" label="Start on boot" valuePropName="checked"><Switch /></Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="syscallsAllow" label="Allowed syscalls"><Input placeholder="comma separated" /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="syscallsDeny" label="Denied syscalls"><Input placeholder="comma separated" /></Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="autostartDelay" label="Start delay (s)"><InputNumber min={0} style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="autostartPriority" label="Start priority"><InputNumber style={{ width: '100%' }} /></Form.Item>
        </Col>
        <Col span={4}>
          <Form.Item name="stopPriority" label="Stop priority"><InputNumber style={{ width: '100%' }} /></Form.Item>
        </Col>
      </Row>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="hostShutdownTimeout" label="Shutdown timeout (s)"><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
        </Col>
      </Row>

      <Typography.Title level={5}>Environment variables</Typography.Title>
      <Form.List name="environment">
        {(fields, { add, remove }) => (
          <>
            {fields.map((field) => (
              <Row key={field.key} gutter={8} style={{ marginBottom: 8 }}>
                <Col span={9}>
                  <Form.Item name={[field.name, 'key']} noStyle rules={[{ required: true, message: 'key' }]}>
                    <Input placeholder="KEY" />
                  </Form.Item>
                </Col>
                <Col span={13}>
                  <Form.Item name={[field.name, 'value']} noStyle>
                    <Input placeholder="value" />
                  </Form.Item>
                </Col>
                <Col span={2}>
                  <Button type="text" danger icon={<DeleteOutlined />} onClick={() => remove(field.name)} />
                </Col>
              </Row>
            ))}
            <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ key: '', value: '' })}>
              Add environment variable
            </Button>
          </>
        )}
      </Form.List>

      <Typography.Title level={5}>Cloud-init</Typography.Title>
      <Row gutter={16}>
        <Col span={8}>
          <Form.Item name="cloudInitUserData" label="user-data">
            <Input.TextArea rows={4} style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="cloudInitNetworkConfig" label="network-config">
            <Input.TextArea rows={4} style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
        <Col span={8}>
          <Form.Item name="cloudInitVendorData" label="vendor-data">
            <Input.TextArea rows={4} style={{ fontFamily: 'monospace' }} />
          </Form.Item>
        </Col>
      </Row>

      <Typography.Title level={5}>Raw configuration (advanced)</Typography.Title>
      <Row gutter={16}>
        <Col span={6}>
          <Form.Item name="rawLxc" label="Advanced container configuration"><Input.TextArea rows={2} style={{ fontFamily: 'monospace' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="rawIdmap" label="raw.idmap"><Input.TextArea rows={2} style={{ fontFamily: 'monospace' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="rawApparmor" label="raw.apparmor"><Input.TextArea rows={2} style={{ fontFamily: 'monospace' }} /></Form.Item>
        </Col>
        <Col span={6}>
          <Form.Item name="rawSeccomp" label="raw.seccomp"><Input.TextArea rows={2} style={{ fontFamily: 'monospace' }} /></Form.Item>
        </Col>
      </Row>
    </Form>
  )

  return (
    <Modal
      title={`Settings — ${name}`}
      open={!!name}
      onCancel={onClose}
      onOk={() => form.submit()}
      okText="Save"
      confirmLoading={saveMutation.isPending}
      width={1100}
      destroyOnClose
      loading={isLoading}
    >
      {fields}
    </Modal>
  )
}