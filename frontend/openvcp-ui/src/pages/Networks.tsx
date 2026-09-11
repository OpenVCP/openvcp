import { useState, useEffect } from 'react'
import { Table, Button, Space, Tag, Modal, Form, Input, Select, InputNumber, Switch, Popconfirm, message, Descriptions, Tooltip, Divider, Alert, Spin } from 'antd'
import { PlusOutlined, ReloadOutlined, DeleteOutlined, LinkOutlined, EditOutlined, SafetyOutlined, GlobalOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api'

interface Network {
  id: string
  name: string
  type: string
  cidr: string
  gateway: string
  dns: string
  dhcp: boolean
  nat: boolean
  vlan: number
  driver: string
  mtu: number
  external: string
  bondedTo: string
  status: string
  usedBy: number
}

interface HostInterface {
  name: string
  state: string
  operstate: string
  mac: string
  mtu: number
  master: string
  speed: number | null
  bondable: boolean
}

const statusColors: Record<string, string> = {
  active: 'success',
  created: 'success',
  pending: 'processing',
  inactive: 'default',
  error: 'error',
}

const bondModes = [
  { value: '802.3ad', label: '802.3ad (LACP)' },
  { value: 'active-backup', label: 'active-backup (failover)' },
  { value: 'balance-rr', label: 'balance-rr (round-robin)' },
  { value: 'balance-xor', label: 'balance-xor' },
  { value: 'broadcast', label: 'broadcast' },
  { value: 'balance-tlb', label: 'balance-tlb' },
  { value: 'balance-alb', label: 'balance-alb' },
]

// Firewall rule editor component
function FirewallRules({ rules, onChange }: { rules: any[]; onChange: (r: any[]) => void }) {
  const [items, setItems] = useState(rules.map((r, i) => ({ ...r, _key: i })))
  useEffect(() => { setItems(rules.map((r, i) => ({ ...r, _key: i }))) }, [rules])

  const protocols = [
    { value: 'tcp', label: 'TCP' },
    { value: 'udp', label: 'UDP' },
    { value: 'icmp', label: 'ICMP' },
    { value: 'icmpv6', label: 'ICMPv6' },
    { value: 'any', label: 'Any' },
  ]
  const actions = [
    { value: 'accept', label: 'accept' },
    { value: 'drop', label: 'drop' },
    { value: 'reject', label: 'reject' },
  ]

  const sync = () => onChange(items.map(({ _key, ...r }) => r))

  const add = () => {
    setItems([...items, { _key: Date.now(), action: 'accept', protocol: 'any' }])
  }
  const remove = (idx: number) => {
    const next = items.filter((_, i) => i !== idx)
    setItems(next)
    sync()
  }
  const update = (idx: number, field: string, value: any) => {
    const next = [...items]
    next[idx] = { ...next[idx], [field]: value }
    setItems(next)
    sync()
  }

  return (
    <div>
      {items.length === 0 && <p style={{ padding: 16, color: '#888', textAlign: 'center' }}>No rules — default policy applies</p>}
      {items.map((r, idx) => (
        <Space key={r._key} size={8} style={{ display: 'flex', flexWrap: 'wrap', padding: '8px 12px', borderBottom: '1px solid var(--ovcp-border)' }}>
          <Select style={{ width: 90 }} value={r.action} options={actions} onChange={(v) => update(idx, 'action', v)} />
          <Select style={{ width: 90 }} value={r.protocol} options={protocols} onChange={(v) => update(idx, 'protocol', v)} />
          <Input size="small" placeholder="Source CIDR" style={{ width: 160 }} value={r.source || ''} onChange={(e) => update(idx, 'source', e.target.value)} />
          <Input size="small" placeholder="Dst port" style={{ width: 100 }} value={r.dport || ''} onChange={(e) => update(idx, 'dport', e.target.value)} />
          <Input size="small" placeholder="Src port" style={{ width: 100 }} value={r.sport || ''} onChange={(e) => update(idx, 'sport', e.target.value)} />
          <Input size="small" placeholder="Comment" style={{ width: 140 }} value={r.comment || ''} onChange={(e) => update(idx, 'comment', e.target.value)} />
          <Button type="default" size="small" danger onClick={() => remove(idx)}>
            <DeleteOutlined />
          </Button>
        </Space>
      ))}
      <Button size="small" icon={<PlusOutlined />} onClick={add} block>Add rule</Button>
    </div>
  )
}

// BGP peer editor component
function BgpPeers({ peers, onChange }: { peers: any[]; onChange: (p: any[]) => void }) {
  const [items, setItems] = useState(peers.map((p, i) => ({ ...p, _key: i })))
  useEffect(() => { setItems(peers.map((p, i) => ({ ...p, _key: i }))) }, [peers])

  const sync = () => onChange(items.map(({ _key, ...p }) => p))

  const add = () => {
    setItems([...items, { _key: Date.now(), address: '', asn: 0, multihop: false }])
  }
  const remove = (idx: number) => {
    const next = items.filter((_, i) => i !== idx)
    setItems(next)
    sync()
  }
  const update = (idx: number, field: string, value: any) => {
    const next = [...items]
    next[idx] = { ...next[idx], [field]: value }
    setItems(next)
    sync()
  }

  return (
    <div>
      {items.length === 0 && <p style={{ padding: 16, color: '#888', textAlign: 'center' }}>No peers configured</p>}
      {items.map((p, idx) => (
        <Space key={p._key} size={8} style={{ display: 'flex', flexWrap: 'wrap', padding: '8px 12px', borderBottom: '1px solid var(--ovcp-border)' }}>
          <Input size="small" placeholder="Peer IP" style={{ width: 150 }} value={p.address || ''} onChange={(e) => update(idx, 'address', e.target.value)} />
          <InputNumber size="small" min={1} max={4294967294} style={{ width: 120 }} placeholder="ASN" value={p.asn || 0} onChange={(v) => update(idx, 'asn', v ?? 0)} />
          <Switch size="small" checked={p.multihop} onChange={(v) => update(idx, 'multihop', v)} checkedChildren="multihop" unCheckedChildren="single-hop" />
          <Button type="default" size="small" danger onClick={() => remove(idx)}>
            <DeleteOutlined />
          </Button>
        </Space>
      ))}
      <Button size="small" icon={<PlusOutlined />} onClick={add} block>Add peer</Button>
    </div>
  )
}

export function Networks() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [detailName, setDetailName] = useState<string | null>(null)
  const [bondTarget, setBondTarget] = useState<Network | null>(null)
  const [editTarget, setEditTarget] = useState<Network | null>(null)
  const [firewallTarget, setFirewallTarget] = useState<Network | null>(null)
  const [routingTarget, setRoutingTarget] = useState<Network | null>(null)
  const [editForm] = Form.useForm()
  const [bondForm] = Form.useForm()
  const [createForm] = Form.useForm()
  const [firewallForm] = Form.useForm()
  const [routingForm] = Form.useForm()

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['networks'] })
  }

  const networks = useQuery<Network[]>({
    queryKey: ['networks'],
    queryFn: async () => (await api.get('/networks')).data?.data ?? [],
  })

  const hostInterfaces = useQuery<HostInterface[]>({
    queryKey: ['network-interfaces'],
    queryFn: async () => (await api.get('/networks/interfaces')).data?.data ?? [],
    enabled: !!bondTarget,
  })

  const detail = useQuery({
    queryKey: ['network', detailName],
    queryFn: async () => (await api.get(`/networks/${detailName}`)).data,
    enabled: !!detailName,
  })

  const createNetwork = useMutation({
    mutationFn: (values: any) => api.post('/networks', values),
    onSuccess: () => {
      message.success('Network created')
      setCreateOpen(false)
      queryClient.invalidateQueries({ queryKey: ['networks'] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Create failed'),
  })

  const updateNetwork = useMutation({
    mutationFn: ({ name, values }: { name: string; values: any }) => api.put(`/networks/${name}`, values),
    onSuccess: () => {
      message.success('Network updated')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Update failed'),
  })

  const deleteNetwork = useMutation({
    mutationFn: (name: string) => api.delete(`/networks/${name}`),
    onSuccess: () => {
      message.success('Network deleted')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Delete failed'),
  })

  const applyFirewall = useMutation({
    mutationFn: ({ name, values }: { name: string; values: any }) => api.put(`/networks/${name}/firewall`, values),
    onSuccess: () => {
      message.success('Firewall applied')
      setFirewallTarget(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Firewall failed'),
  })

  const firewallState = useQuery({
    queryKey: ['firewall', firewallTarget?.name],
    queryFn: async () => (await api.get(`/networks/${firewallTarget!.name}/firewall`)).data,
    enabled: !!firewallTarget,
  })

  useEffect(() => {
    if (firewallTarget && firewallState.data) {
      firewallForm.setFieldsValue({
        enabled: firewallState.data.enabled !== false,
        defaultPolicy: firewallState.data.defaultPolicy || 'drop',
        rules: firewallState.data.rules || [],
      })
    }
  }, [firewallTarget, firewallState.data, firewallForm])

  const applyRouting = useMutation({
    mutationFn: (values: any) => api.put('/routing', values),
    onSuccess: () => {
      message.success('Routing applied')
      setRoutingTarget(null)
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Routing failed'),
  })

  const routingState = useQuery({
    queryKey: ['routing'],
    queryFn: async () => (await api.get('/routing')).data,
    enabled: !!routingTarget,
  })

  useEffect(() => {
    if (routingTarget && routingState.data) {
      routingForm.setFieldsValue({
        enabled: routingState.data.enabled !== false,
        asn: routingState.data.asn || 65000,
        routerId: routingState.data.routerId || '10.124.0.1',
        evpn: routingState.data.evpn !== false,
        peers: routingState.data.peers || [],
      })
    }
  }, [routingTarget, routingState.data, routingForm])

  const createBond = useMutation({
    mutationFn: (values: any) => api.post(`/networks/${bondTarget?.name}/bond`, values),
    onSuccess: (res: any) => {
      message.success(res?.data?.message || 'Bond created')
      setBondTarget(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Bond failed'),
  })

  const mtuOptions = (name: string) => ({
    onClick: undefined,
    render: (v: number) => (
      <Tooltip title="Click to edit MTU">
        <Select
          size="small"
          value={v}
          style={{ width: 90 }}
          options={[9000, 4088, 1500, 1492, 1280].map((m) => ({ value: m, label: m }))}
          onChange={(m) => updateNetwork.mutate({ name, values: { mtu: m } })}
        />
      </Tooltip>
    ),
  })

  const columns = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 150, render: (n: string) => <b>{n}</b> },
    {
      title: 'Type',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (t: string) => <Tag color={t === 'bridge' ? 'blue' : t === 'ovn' ? 'purple' : 'geekblue'}>{t}</Tag>,
    },
    { title: 'CIDR', dataIndex: 'cidr', key: 'cidr', width: 140, render: (v: string) => v || '—' },
    { title: 'Gateway', dataIndex: 'gateway', key: 'gateway', width: 110, render: (v: string) => v || '—' },
    { title: 'DNS', dataIndex: 'dns', key: 'dns', width: 110, render: (v: string) => v || '—' },
    {
      title: 'DHCP', dataIndex: 'dhcp', key: 'dhcp', width: 70,
      render: (v: boolean) => (v ? <Tag color="green">ON</Tag> : <Tag>OFF</Tag>),
    },
    {
      title: 'NAT', dataIndex: 'nat', key: 'nat', width: 70,
      render: (v: boolean) => (v ? <Tag color="green">ON</Tag> : <Tag>OFF</Tag>),
    },
    {
      title: 'MTU', dataIndex: 'mtu', key: 'mtu', width: 110,
      render: (v: number, r: Network) => mtuOptions(r.name).render(v),
    },
    {
      title: 'Driver',
      dataIndex: 'driver',
      key: 'driver',
      width: 100,
      render: (v: string) => (
        <Tooltip title={v === 'openvswitch' ? 'Open vSwitch bridge' : 'Linux bridge'}>
          <Tag color={v === 'openvswitch' ? 'orange' : 'default'}>{v}</Tag>
        </Tooltip>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 90,
      render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 240,
      render: (_: unknown, record: Network) => (
        <Space>
          <Button type="link" size="small" onClick={() => setDetailName(record.name)}>Details</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => {
            setEditTarget(record)
            editForm.setFieldsValue({ mtu: record.mtu, description: '' })
          }}>
            Edit
          </Button>
          <Tooltip title="Aggregate this interface into a Linux bond (LACP / failover)">
            <Button type="link" size="small" icon={<LinkOutlined />} onClick={() => { setBondTarget(record); bondForm.resetFields() }}>
              Bond
            </Button>
          </Tooltip>
          <Tooltip title="Configure nftables firewall rules for this network">
            <Button type="link" size="small" icon={<SafetyOutlined />} onClick={() => { setFirewallTarget(record); firewallForm.resetFields() }}>
              Firewall
            </Button>
          </Tooltip>
          <Tooltip title="Configure FRR BGP/EVPN routing for this network">
            <Button type="link" size="small" icon={<GlobalOutlined />} onClick={() => { setRoutingTarget(record); routingForm.resetFields() }}>
              Routing
            </Button>
          </Tooltip>
          <Popconfirm title="Delete this network?" onConfirm={() => deleteNetwork.mutate(record.name)}>
            <Button type="default" size="small" danger icon={<DeleteOutlined />}>
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0 }}>Networks</h2>
          <span style={{ color: '#888' }}>Network grouping and management</span>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={invalidate}>Refresh</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => { createForm.resetFields(); setCreateOpen(true) }}>
            Create Network
          </Button>
        </Space>
      </div>

      <Table<Network>
        loading={networks.isLoading}
        dataSource={networks.data}
        columns={columns}
        rowKey="id"
        pagination={{ pageSize: 20 }}
        size="small"
      />

      <Modal
        title="Create Network"
        open={createOpen}
        onCancel={() => setCreateOpen(false)}
        onOk={() => createForm.submit()}
        confirmLoading={createNetwork.isPending}
        okText="Create"
        width={560}
      >
        <Form form={createForm} layout="vertical" onFinish={(values) => createNetwork.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a network name' }]}>
            <Input placeholder="e.g. vmbr-net0" />
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="type" label="Type" initialValue="bridge" style={{ width: 200 }}>
              <Select
                options={[
                  { value: 'bridge', label: 'bridge (L2/L3)' },
                  { value: 'ovn', label: 'ovn (L3 / OVN)' },
                  { value: 'vxlan', label: 'vxlan (L2 tunnel / OVS)' },
                ]}
              />
            </Form.Item>
            <Form.Item name="bridgeDriver" label="Bridge driver" initialValue="linux" style={{ width: 200 }}>
              <Select
                options={[
                  { value: 'linux', label: 'Linux bridge' },
                  { value: 'openvswitch', label: 'Open vSwitch (OVS)' },
                ]}
              />
            </Form.Item>
          </Space>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="vlan" label="VLAN (tag 802.1Q)" initialValue={0}>
              <InputNumber min={0} max={4094} style={{ width: 220 }} />
            </Form.Item>
            <Form.Item name="mtu" label="MTU" initialValue={1500}>
              <InputNumber min={576} max={65520} style={{ width: 220 }} />
            </Form.Item>
          </Space>
          <Form.Item name="vxlanRemoteIp" label="VXLAN remote IP" noStyle>
            <Input placeholder="e.g. 10.10.0.2" />
          </Form.Item>
          <Form.Item name="vxlanVni" label="VXLAN VNI" noStyle initialValue={0}>
            <InputNumber min={1} max={16777215} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="vxlanLocalIp" label="VXLAN local IP (optional)" noStyle>
            <Input placeholder="e.g. 10.10.0.1" />
          </Form.Item>
          <Form.Item name="ipv4Address" label="IPv4 subnet (L3 / gateway + DHCP)">
            <Input placeholder="e.g. 192.168.100.1/24" />
          </Form.Item>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="ipv4Gateway" label="IPv4 gateway">
              <Input placeholder="e.g. 192.168.100.1" style={{ width: 220 }} />
            </Form.Item>
            <Form.Item name="dns" label="DNS nameservers">
              <Input placeholder="e.g. 1.1.1.1, 8.8.8.8" style={{ width: 220 }} />
            </Form.Item>
          </Space>
          <Space size="large" style={{ display: 'flex' }}>
            <Form.Item name="ipv4DhcpStart" label="DHCP start">
              <Input placeholder="e.g. 192.168.100.50" style={{ width: 180 }} />
            </Form.Item>
            <Form.Item name="ipv4DhcpEnd" label="DHCP end">
              <Input placeholder="e.g. 192.168.100.250" style={{ width: 180 }} />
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
          <Form.Item name="description" label="Description">
            <Input />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Aggregate interface (bond)"
        open={!!bondTarget}
        onCancel={() => setBondTarget(null)}
        onOk={() => bondForm.submit()}
        confirmLoading={createBond.isPending}
        okText="Create Bond"
        width={620}
      >
        {bondTarget && (
          <Form
            form={bondForm}
            layout="vertical"
            initialValues={{
              mode: '802.3ad',
              mtu: 1500,
              ipv4Nat: true,
              bridgeName: `vmbr-${bondTarget.name}`,
              bondName: `bond-${bondTarget.name}`,
            }}
            onFinish={(values) => createBond.mutate(values)}
          >
            <p style={{ color: '#888' }}>
              The bond is created on the host (NetworkManager) and bridged into a managed L2 segment — same layout as a
              bond + Linux bridge.
            </p>
            <Space size="large" style={{ display: 'flex' }}>
              <Form.Item name="bondName" label="Bond interface" style={{ width: 250 }}>
                <Input />
              </Form.Item>
              <Form.Item name="bridgeName" label="Bridge network" style={{ width: 250 }}>
                <Input />
              </Form.Item>
            </Space>
            <Form.Item name="members" label="Member interfaces" rules={[{ required: true, message: 'Select at least one interface' }]}>
              <Select
                mode="multiple"
                placeholder="Select physical interfaces"
                loading={hostInterfaces.isLoading}
                options={(hostInterfaces.data || [])
                  .filter((i) => i.bondable)
                  .map((i) => ({
                    value: i.name,
                    label: `${i.name} (${i.operstate}, ${i.speed ?? '?'} Mb/s)`,
                  }))}
              />
            </Form.Item>
            <Space size="large" style={{ display: 'flex' }}>
              <Form.Item name="mode" label="Bond mode" style={{ width: 240 }}>
                <Select options={bondModes} />
              </Form.Item>
              <Form.Item name="mtu" label="MTU" style={{ width: 240 }}>
                <InputNumber min={576} max={65520} style={{ width: '100%' }} />
              </Form.Item>
            </Space>
            <Divider style={{ margin: '8px 0' }} />
            <Form.Item name="ipv4Address" label="IPv4 subnet (optional)">
              <Input placeholder="e.g. 192.168.200.1/24" />
            </Form.Item>
            <Form.Item name="ipv4Nat" label="NAT (internet)" valuePropName="checked">
              <Switch />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title={`Edit interface: ${editTarget?.name}`}
        open={!!editTarget}
        onCancel={() => setEditTarget(null)}
        onOk={() => editForm.submit()}
        confirmLoading={updateNetwork.isPending}
        okText="Save"
        width={480}
      >
        {editTarget && (
          <Form
            form={editForm}
            layout="vertical"
            onFinish={(values) => {
              const payload: any = { mtu: values.mtu }
              if (editTarget.type === 'bridge' || editTarget.type === 'ovn') {
                payload.description = values.description ?? ''
              }
              updateNetwork.mutate({ name: editTarget.name, values: payload })
              setEditTarget(null)
            }}
          >
            <p style={{ color: '#888' }}>
              {editTarget.type === 'physical'
                ? 'This is a host NIC — the MTU below is applied directly to the interface.'
                : 'The MTU below is applied to the virtual bridge / allocated segment.'}
            </p>
            <Form.Item name="mtu" label="MTU" rules={[{ required: true, message: 'Enter MTU' }]}>
              <InputNumber min={576} max={65520} style={{ width: '100%' }} />
            </Form.Item>
            {(editTarget.type === 'bridge' || editTarget.type === 'ovn') && (
              <Form.Item name="description" label="Description">
                <Input />
              </Form.Item>
            )}
          </Form>
        )}
      </Modal>

      <Modal
        title={`Network: ${detailName}`}
        open={!!detailName}
        onCancel={() => { setDetailName(null); queryClient.removeQueries({ queryKey: ['network', detailName] }) }}
        footer={
          <Button onClick={() => { setDetailName(null); queryClient.removeQueries({ queryKey: ['network', detailName] }) }}>Close</Button>
        }
        width={640}
      >
        {detail.isLoading && <p>Loading…</p>}
{detail.data && (
            <Descriptions bordered size="small" column={1}>
              <Descriptions.Item label="Name">{detail.data.name}</Descriptions.Item>
              <Descriptions.Item label="Type">
                <Tag color={detail.data.type === 'bridge' ? 'blue' : 'purple'}>{detail.data.type}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Status">{detail.data.status}</Descriptions.Item>
              <Descriptions.Item label="Managed">{String(detail.data.managed)}</Descriptions.Item>
              <Descriptions.Item label="Description">{detail.data.description || '—'}</Descriptions.Item>
              <Descriptions.Item label="Interfaces using it">
                {Array.isArray(detail.data.usedBy) ? detail.data.usedBy.length : 0}
              </Descriptions.Item>
              {Object.entries(detail.data.config || {}).map(([k, v]) => (
                <Descriptions.Item label={k} key={k}>
                  <code>{String(v)}</code>
                </Descriptions.Item>
              ))}
            </Descriptions>
          )}
        </Modal>

      <Modal
        title={`Firewall: ${firewallTarget?.name}`}
        open={!!firewallTarget}
        onCancel={() => setFirewallTarget(null)}
        onOk={() => firewallForm.submit()}
        confirmLoading={applyFirewall.isPending}
        okButtonProps={{ disabled: firewallState.isLoading }}
        okText="Apply"
        width={720}
      >
        {firewallTarget && firewallState.isLoading && (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin /> <span style={{ color: '#888' }}>Loading current rules…</span>
          </div>
        )}
        {firewallTarget && !firewallState.isLoading && (
          <Form
            form={firewallForm}
            layout="vertical"
            initialValues={{
              enabled: true,
              defaultPolicy: 'drop',
              rules: [],
            }}
            onFinish={(values) => applyFirewall.mutate({ name: firewallTarget.name, values })}
          >
            <Alert
              message="Rules apply to traffic forwarded through this network (FORWARD hook)."
              type="info"
              style={{ marginBottom: 16 }}
            />
            <Form.Item name="enabled" valuePropName="checked" label="Enabled">
              <Switch />
            </Form.Item>
            <Form.Item name="defaultPolicy" label="Default policy">
              <Select
                options={[
                  { value: 'drop', label: 'drop (silent)' },
                  { value: 'reject', label: 'reject (ICMP/ICMPv6 response)' },
                  { value: 'accept', label: 'accept (permissive)' },
                ]}
                style={{ width: '100%' }}
              />
            </Form.Item>
            <Form.Item name="rules" label="Rules" noStyle>
              <div style={{ border: '1px solid var(--ovcp-border)', borderRadius: 6, minHeight: 180 }}>
                <FirewallRules
                  rules={firewallForm.getFieldValue('rules') || []}
                  onChange={(r) => firewallForm.setFieldsValue({ rules: r })}
                />
              </div>
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal
        title="Routing (FRR BGP / EVPN)"
        open={!!routingTarget}
        onCancel={() => setRoutingTarget(null)}
        onOk={() => routingForm.submit()}
        confirmLoading={applyRouting.isPending}
        okButtonProps={{ disabled: routingState.isLoading }}
        okText="Apply"
        width={720}
      >
        {routingTarget && routingState.isLoading && (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <Spin /> <span style={{ color: '#888' }}>Loading current routing config…</span>
          </div>
        )}
        {routingTarget && !routingState.isLoading && (
        <Form
          form={routingForm}
          layout="vertical"
          initialValues={{
            enabled: true,
            asn: 65000,
            routerId: '10.124.0.1',
            evpn: true,
            peers: [],
          }}
          onFinish={(values) => applyRouting.mutate(values)}
        >
          <Alert
            message="Global FRR BGP configuration. Applied system-wide — not per-network."
            type="info"
            style={{ marginBottom: 16 }}
          />
          <Form.Item name="enabled" valuePropName="checked" label="Enable routing (starts bgpd)">
            <Switch />
          </Form.Item>
          <Form.Item name="asn" label="Local ASN">
            <InputNumber min={1} max={4294967294} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="routerId" label="Router ID (IPv4)">
            <Input placeholder="e.g. 10.124.0.1" />
          </Form.Item>
          <Form.Item name="evpn" valuePropName="checked" label="EVPN (advertise-all-vni)">
            <Switch />
          </Form.Item>
          <Form.Item name="peers" label="BGP Peers" noStyle>
            <div style={{ border: '1px solid var(--ovcp-border)', borderRadius: 6, minHeight: 140 }}>
              <BgpPeers
                peers={routingForm.getFieldValue('peers') || []}
                onChange={(p) => routingForm.setFieldsValue({ peers: p })}
              />
            </div>
          </Form.Item>
          </Form>
        )}
      </Modal>
    </div>
  )
}