import { useState, useRef, useCallback } from 'react'
import {
  Modal, Steps, Form, Input, InputNumber, Select, Switch, Button, Divider,
  Descriptions, Space, Row, Col, Typography, Alert, message,
} from 'antd'
import {
  PlusOutlined, DeleteOutlined, SafetyCertificateOutlined, CloudServerOutlined,
  DashboardOutlined, DatabaseOutlined, DeploymentUnitOutlined, SettingOutlined,
} from '@ant-design/icons'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api'

const { Text } = Typography

interface InstanceCreateModalProps {
  open: boolean
  onClose: () => void
}

interface ImageItem {
  id: string
  fingerprint: string
  name: string
  description: string
  type: string
  architecture?: string
}

interface NetworkItem {
  id: string
  name: string
  type: string
}

interface PoolItem {
  name: string
  driver: string
  status?: string
}

interface ProfileItem {
  name: string
}

const STEPS = [
  { title: 'Properties' },
  { title: 'Compute & Memory' },
  { title: 'Storage & Network' },
  { title: 'Security & Startup' },
  { title: 'Cloud-init & Advanced' },
  { title: 'Review' },
]

const STEP_FIELDS: string[][] = [
  ['name', 'description', 'type', 'image', 'profiles'],
  ['cpu', 'cpuQuota', 'cpuPriority', 'processes', 'memory', 'swap', 'memoryEnforce'],
  ['pool', 'disk', 'network', 'ip', 'ipv6', 'mac'],
  ['privileged', 'nesting', 'idmapIsolated', 'syscallsAllow', 'syscallsDeny', 'autostart', 'autostartDelay', 'autostartPriority', 'stopPriority', 'hostShutdownTimeout'],
  ['environment'],
]

const INITIAL_VALUES: Record<string, any> = { type: 'container', start: true, swap: true }

function buildPayload(vals: Record<string, any>) {
  const memory = vals.memory && typeof vals.memory === 'number' ? `${vals.memory}GiB` : undefined
  return {
    name: vals.name,
    description: vals.description,
    type: vals.type || 'container',
    image: vals.image,
    cpu: vals.cpu,
    cpuQuota: vals.cpuQuota,
    cpuPriority: vals.cpuPriority,
    processes: vals.processes,
    memory,
    swap: typeof vals.swap === 'boolean' ? vals.swap : undefined,
    memoryEnforce: vals.memoryEnforce,
    pool: vals.pool,
    disk: vals.disk,
    network: vals.network,
    ip: vals.ip,
    ipv6: vals.ipv6,
    mac: vals.mac,
    privileged: vals.privileged,
    nesting: vals.nesting,
    idmapIsolated: vals.idmapIsolated,
    syscallsAllow: vals.syscallsAllow,
    syscallsDeny: vals.syscallsDeny,
    autostart: vals.autostart,
    autostartDelay: vals.autostartDelay,
    autostartPriority: vals.autostartPriority,
    stopPriority: vals.stopPriority,
    hostShutdownTimeout: vals.hostShutdownTimeout,
    environment: (vals.environment ?? []) as { key: string; value: string }[],
    cloudInitUserData: vals.cloudInitUserData,
    cloudInitNetworkConfig: vals.cloudInitNetworkConfig,
    cloudInitVendorData: vals.cloudInitVendorData,
    rawLxc: vals.rawLxc,
    rawIdmap: vals.rawIdmap,
    rawApparmor: vals.rawApparmor,
    rawSeccomp: vals.rawSeccomp,
    profiles: vals.profiles ?? [],
    start: vals.start !== false,
  }
}

export function InstanceCreateModal({ open, onClose }: InstanceCreateModalProps) {
  const [form] = Form.useForm()
  const [current, setCurrent] = useState(0)
  const valuesRef = useRef<Record<string, any>>({ ...INITIAL_VALUES })
  const [reviewValues, setReviewValues] = useState<Record<string, any>>({ ...INITIAL_VALUES })
  const queryClient = useQueryClient()

  const { data: images } = useQuery<ImageItem[]>({
    queryKey: ['images-all'],
    queryFn: () => api.get('/images').then((r) => r.data?.data ?? []),
    enabled: open,
  })
  const { data: networks } = useQuery<NetworkItem[]>({
    queryKey: ['networks'],
    queryFn: () => api.get('/networks').then((r) => r.data?.data ?? []),
    enabled: open,
  })
  const { data: pools } = useQuery<PoolItem[]>({
    queryKey: ['storage-pools'],
    queryFn: () => api.get('/storage-pools').then((r) => r.data?.data ?? []),
    enabled: open,
  })
  const { data: profiles } = useQuery<ProfileItem[]>({
    queryKey: ['profiles'],
    queryFn: () => api.get('/profiles').then((r) => r.data?.data ?? []),
    enabled: open,
  })

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/instances', payload),
    onSuccess: () => {
      message.success('Container created with the applied resources')
      queryClient.invalidateQueries({ queryKey: ['containers'] })
      handleClose()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const handleClose = () => {
    setCurrent(0)
    form.resetFields()
    valuesRef.current = { ...INITIAL_VALUES }
    setReviewValues({ ...INITIAL_VALUES })
    onClose()
  }

  const handleValuesChange = useCallback((_changed: Record<string, any>, all: Record<string, any>) => {
    valuesRef.current = { ...valuesRef.current, ...all }
  }, [])

  const next = async () => {
    if (current === STEPS.length - 1) {
      createMutation.mutate(buildPayload(valuesRef.current))
      return
    }
    try {
      await form.validateFields(STEP_FIELDS[current])
      valuesRef.current = { ...valuesRef.current, ...form.getFieldsValue(STEP_FIELDS[current]) }
      setReviewValues({ ...valuesRef.current })
      setCurrent((c) => c + 1)
    } catch {
      /* validation errors shown inline */
    }
  }

  const back = () => setCurrent((c) => Math.max(0, c - 1))

  const type = Form.useWatch('type', form) ?? reviewValues.type ?? 'container'
  const imageOptions = (images ?? [])
    .filter((img) => img.type === type)
    .map((img) => ({
      value: img.fingerprint,
      label: `${img.name || img.description || img.fingerprint.slice(0, 12)} (${img.architecture || ''})`.trim(),
    }))
  const networkOptions = (networks ?? [])
    .filter((n) => n.type === 'bridge')
    .map((n) => ({ value: n.name, label: n.name }))
  const poolOptions = (pools ?? []).map((p) => ({ value: p.name, label: `${p.name} (${p.driver})` }))
  const profileOptions = (profiles ?? []).map((p) => ({ value: p.name, label: p.name }))

  const v = reviewValues

  return (
    <Modal
      title="Create Container — New Instance"
      open={open}
      onCancel={handleClose}
      width={1000}
      footer={null}
      destroyOnClose
    >
      <Steps
        current={current}
        size="small"
        labelPlacement="vertical"
        responsive={false}
        items={STEPS.map((s, i) => ({
          title: s.title,
          icon:
            i === 0 ? <CloudServerOutlined /> :
            i === 1 ? <DashboardOutlined /> :
            i === 2 ? <DatabaseOutlined /> :
            i === 3 ? <SafetyCertificateOutlined /> :
            i === 4 ? <DeploymentUnitOutlined /> : <SettingOutlined />,
        }))}
        style={{ marginBottom: 24 }}
      />
      <Form
        form={form}
        layout="vertical"
        onValuesChange={handleValuesChange}
        initialValues={INITIAL_VALUES}
      >
        {current === 0 && (
          <>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Instance name is required' }]}>
                  <Input placeholder="e.g. web-01" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="description" label="Description">
                  <Input placeholder="Optional description" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="type" label="Instance type">
                  <Select
                    options={[
                      { value: 'container', label: 'Openvcp Container' },
                      { value: 'virtual-machine', label: 'Openvcp Machine' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="image" label="Image" rules={[{ required: true, message: 'Select an image' }]}>
                  <Select placeholder="Image" options={imageOptions} showSearch optionFilterProp="label" />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="profiles" label="Profiles">
              <Select mode="multiple" placeholder="Profiles (e.g. default)" options={profileOptions} allowClear />
            </Form.Item>
            <Divider />
            <Form.Item name="start" label="Power on after creation" valuePropName="checked">
              <Switch />
            </Form.Item>
          </>
        )}

        {current === 1 && (
          <>
            <Typography.Title level={5}>Compute</Typography.Title>
            <Row gutter={16}>
              <Col span={6}>
                <Form.Item name="cpu" label="vCPUs" rules={[{ required: true, message: 'vCPUs required' }]}>
                  <InputNumber min={1} max={128} style={{ width: '100%' }} placeholder="2" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="cpuQuota" label="CPU quota (%)" tooltip="limits.cpu.allowance">
                  <InputNumber min={1} max={1000} style={{ width: '100%' }} placeholder="100" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="cpuPriority" label="CPU priority" tooltip="limits.cpu.priority">
                  <InputNumber min={1} max={100} style={{ width: '100%' }} placeholder="10" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="processes" label="Process limit" tooltip="limits.processes">
                  <InputNumber min={1} style={{ width: '100%' }} placeholder="4096" />
                </Form.Item>
              </Col>
            </Row>
            <Typography.Title level={5} style={{ marginTop: 16 }}>Memory</Typography.Title>
            <Row gutter={16}>
              <Col span={6}>
                <Form.Item name="memory" label="Memory (GiB)" rules={[{ required: true, message: 'Memory required' }]}>
                  <InputNumber min={1} max={1024} style={{ width: '100%' }} placeholder="2" />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="swap" label="Swap" tooltip="limits.memory.swap">
                  <Select
                    options={[
                      { value: true, label: 'Enabled' },
                      { value: false, label: 'Disabled' },
                    ]}
                  />
                </Form.Item>
              </Col>
              <Col span={6}>
                <Form.Item name="memoryEnforce" label="Enforce" tooltip="limits.memory.enforce">
                  <Select
                    allowClear
                    options={[
                      { value: 'hard', label: 'Hard' },
                      { value: 'soft', label: 'Soft' },
                    ]}
                  />
                </Form.Item>
              </Col>
            </Row>
          </>
        )}

        {current === 2 && (
          <>
            <Typography.Title level={5}>Storage</Typography.Title>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="pool" label="Storage pool" rules={[{ required: true, message: 'Select a pool' }]}>
                  <Select placeholder="Storage pool" options={poolOptions} showSearch />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="disk" label="Root disk (GiB)" rules={[{ required: true, message: 'Disk size required' }]}>
                  <InputNumber min={1} style={{ width: '100%' }} placeholder="10" />
                </Form.Item>
              </Col>
            </Row>
            <Typography.Title level={5} style={{ marginTop: 16 }}>Network</Typography.Title>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="network" label="Network" tooltip="Openvcp managed network">
                  <Select placeholder="Network" options={networkOptions} showSearch allowClear />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="ip" label="Static IPv4">
                  <Input placeholder="10.124.0.50" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="ipv6" label="Static IPv6">
                  <Input placeholder="fd42::10" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="mac" label="MAC address" tooltip="hwaddr; leave empty to auto-generate">
                  <Input placeholder="e.g. 00:16:3e:ab:cd:ef" />
                </Form.Item>
              </Col>
            </Row>
          </>
        )}

        {current === 3 && (
          <>
            <Typography.Title level={5}>Security</Typography.Title>
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="privileged" label="Privileged" valuePropName="checked" tooltip="security.privileged">
                  <Switch />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="nesting" label="Allow nesting" valuePropName="checked" tooltip="security.nesting">
                  <Switch />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="idmapIsolated" label="Isolated ID map" valuePropName="checked" tooltip="security.idmap.isolated">
                  <Switch />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="syscallsAllow" label="Allowed syscalls" tooltip="security.syscalls.allow (comma separated)">
                  <Input placeholder="e.g. mount" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="syscallsDeny" label="Denied syscalls" tooltip="security.syscalls.deny (comma separated)">
                  <Input placeholder="e.g. mknod" />
                </Form.Item>
              </Col>
            </Row>
            <Typography.Title level={5} style={{ marginTop: 16 }}>Startup</Typography.Title>
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="autostart" label="Start on boot" valuePropName="checked" tooltip="boot.autostart">
                  <Switch />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="autostartDelay" label="Start delay (s)" tooltip="boot.autostart.delay">
                  <InputNumber min={0} style={{ width: '100%' }} placeholder="0" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="autostartPriority" label="Start priority" tooltip="boot.autostart.priority">
                  <InputNumber min={1} style={{ width: '100%' }} placeholder="10" />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={8}>
                <Form.Item name="stopPriority" label="Stop priority" tooltip="boot.stop.priority">
                  <InputNumber min={1} style={{ width: '100%' }} placeholder="10" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="hostShutdownTimeout" label="Host shutdown timeout (s)" tooltip="boot.host_shutdown_timeout">
                  <InputNumber min={1} style={{ width: '100%' }} placeholder="30" />
                </Form.Item>
              </Col>
            </Row>
          </>
        )}

        {current === 4 && (
          <>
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
                  <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add()} style={{ marginBottom: 16 }}>
                    Add environment variable
                  </Button>
                </>
              )}
            </Form.List>
            <Typography.Title level={5} style={{ marginTop: 8 }}>Cloud-init</Typography.Title>
            <Form.Item name="cloudInitUserData" label="Cloud-init user-data">
              <Input.TextArea rows={3} placeholder="#cloud-config&#10;packages:&#10;  - nginx" style={{ fontFamily: 'monospace' }} />
            </Form.Item>
            <Form.Item name="cloudInitNetworkConfig" label="Cloud-init network-config">
              <Input.TextArea rows={3} placeholder="network:&#10;  version: 2" style={{ fontFamily: 'monospace' }} />
            </Form.Item>
            <Typography.Title level={5} style={{ marginTop: 8 }}>Raw configuration (advanced)</Typography.Title>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="rawLxc" label="Advanced container configuration">
                  <Input.TextArea rows={2} placeholder="Container configuration" style={{ fontFamily: 'monospace' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="rawIdmap" label="raw.idmap">
                  <Input.TextArea rows={2} placeholder="both 1000 1000" style={{ fontFamily: 'monospace' }} />
                </Form.Item>
              </Col>
            </Row>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item name="rawApparmor" label="raw.apparmor">
                  <Input.TextArea rows={2} style={{ fontFamily: 'monospace' }} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="rawSeccomp" label="raw.seccomp">
                  <Input.TextArea rows={2} style={{ fontFamily: 'monospace' }} />
                </Form.Item>
              </Col>
            </Row>
          </>
        )}

        {current === 5 && (
          <div>
            <Alert
              type="info"
              showIcon
              message="Review the configuration below before creating the instance."
              style={{ marginBottom: 16 }}
            />
            <Descriptions
              bordered
              size="small"
              column={2}
              items={[
                { key: 'name', label: 'Name', children: <Text strong>{v.name || '—'}</Text> },
                { key: 'type', label: 'Type', children: v.type === 'virtual-machine' ? 'Machine' : 'Container' },
                {
                  key: 'image',
                  label: 'Image',
                  children: imageOptions.find((o) => o.value === v.image)?.label || v.image || '—',
                },
                { key: 'profiles', label: 'Profiles', children: v.profiles?.length ? v.profiles.join(', ') : 'default' },
                { key: 'cpu', label: 'vCPUs', children: v.cpu ? `${v.cpu} (quota ${v.cpuQuota || 100}%, priority ${v.cpuPriority || 10})` : '—' },
                {
                  key: 'mem',
                  label: 'Memory',
                  children: v.memory ? `${v.memory} GiB${v.swap === false ? ', swap disabled' : ''}` : '—',
                },
                { key: 'processes', label: 'Process limit', children: v.processes || '—' },
                { key: 'storage', label: 'Storage', children: v.pool ? `${v.disk || '?'} GiB on ${v.pool}` : '—' },
                {
                  key: 'network',
                  label: 'Network',
                  children: v.network
                    ? `${v.network}${v.ip ? ` @ ${v.ip}` : ''}${v.ipv6 ? ` / ${v.ipv6}` : ''}`
                    : '—',
                },
                {
                  key: 'security',
                  label: 'Security',
                  children: [v.privileged ? 'privileged' : '', v.nesting ? 'nesting' : '', v.idmapIsolated ? 'isolated idmap' : '']
                    .filter(Boolean).join(', ') || 'unprivileged',
                },
                {
                  key: 'startup',
                  label: 'Startup',
                  children: v.autostart ? 'autostart on' : 'manual',
                },
                {
                  key: 'env',
                  label: 'Environment',
                  children: (v.environment || []).length ? `${(v.environment as { key: string }[]).length} variable(s)` : '—',
                },
                {
                  key: 'cloudinit',
                  label: 'Cloud-init',
                  children: v.cloudInitUserData ? 'user-data set' : '—',
                },
                { key: 'start', label: 'Power on', children: v.start === false ? 'No' : 'Yes' },
              ]}
            />
          </div>
        )}

        <Divider />
        <Space style={{ display: 'flex', justifyContent: 'space-between' }}>
          <Button disabled={current === 0} onClick={back}>Back</Button>
          <Space>
            <Button onClick={handleClose}>Cancel</Button>
            <Button type="primary" loading={createMutation.isPending} onClick={next}>
              {current === STEPS.length - 1 ? 'Create Instance' : 'Next'}
            </Button>
          </Space>
        </Space>
      </Form>
    </Modal>
  )
}
