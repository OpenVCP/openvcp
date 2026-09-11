import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Dropdown, Modal, Form, Input, InputNumber, Select, message, Divider } from 'antd'
import { PlusOutlined, MoreOutlined, ReloadOutlined, SettingOutlined, InfoCircleOutlined, PoweroffOutlined, SyncOutlined, MonitorOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'
import { useNavigate } from 'react-router-dom'

interface Host {
  id: string
  name: string
  status: string
  cpuCores: number
  cpuThreads: number
  memoryBytes: number
  zone: string
  description?: string
  ip?: string
  port?: number
  sshUser?: string
  authType?: string
  hasAuth?: boolean
  agentVersion: string
  engineVersion: string
  engineStatus: string
  osName?: string
  osVersion?: string
  kernel?: string
}

const statusColors: Record<string, string> = {
  online: 'success',
  offline: 'error',
  maintenance: 'warning',
  error: 'error',
  unknown: 'default',
}

const engineColors: Record<string, string> = {
  up: 'success',
  down: 'error',
  unknown: 'default',
}

export function Hosts() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [configTarget, setConfigTarget] = useState<Host | null>(null)
  const [infoTarget, setInfoTarget] = useState<Host | null>(null)
  const [registerOpen, setRegisterOpen] = useState(false)
  const [configForm] = Form.useForm()
  const [registerForm] = Form.useForm()

  const { data, isLoading, error } = useQuery<Host[]>({
    queryKey: ['hosts'],
    queryFn: async () => {
      const response = await api.get('/hosts')
      return (response.data?.data ?? []) as Host[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['hosts'] })

  const actionMutation = useMutation({
    mutationFn: ({ name, op }: { name: string; op: string }) => api.post(`/hosts/${name}/${op}`),
    onSuccess: () => {
      message.success('Operation completed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Operation failed'),
  })

  const configMutation = useMutation({
    mutationFn: (values: { zone: string; description: string }) =>
      api.put(`/hosts/${configTarget?.name}`, values),
    onSuccess: () => {
      message.success('Host config saved')
      setConfigTarget(null)
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Save failed'),
  })

  const registerMutation = useMutation({
    mutationFn: (values: { name: string; ip?: string; port?: number; sshUser?: string; authType?: string; authSecret?: string; zone?: string; description?: string }) =>
      api.post('/hosts', values),
    onSuccess: () => {
      message.success('Host registered')
      setRegisterOpen(false)
      registerForm.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Register failed'),
  })

  const registerAuthType = Form.useWatch('authType', registerForm)

  const columns: ColumnType<Host>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
    { title: 'Runtime', dataIndex: 'engineStatus', key: 'engineStatus', width: 100, render: (status: string) => <Tag color={engineColors[status] || 'default'}>{status}</Tag> },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 100 },
    { title: 'Description', dataIndex: 'description', key: 'description', width: 200, render: (d?: string) => d || '—' },
    { title: 'CPU', dataIndex: 'cpuCores', key: 'cpuCores', width: 110, render: (cores: number, record: Host) => `${cores} / ${record.cpuThreads} threads` },
    { title: 'Memory', dataIndex: 'memoryBytes', key: 'memoryBytes', width: 120, render: (mem: number) => `${(mem / 1024 / 1024 / 1024).toFixed(1)} GB` },
    { title: 'Agent', dataIndex: 'agentVersion', key: 'agentVersion', width: 110 },
    { title: 'Version', dataIndex: 'engineVersion', key: 'engineVersion', width: 110 },
    {
      title: 'Actions',
      key: 'actions',
      width: 140,
      render: (_, record) => {
        const menuItems = [
          { key: 'config', label: 'Config', icon: <SettingOutlined /> },
          { key: 'info', label: 'Info', icon: <InfoCircleOutlined /> },
          { key: 'services', label: 'Services', icon: <MonitorOutlined /> },
          { type: 'divider' as const },
          { key: 'reboot', label: 'Reboot', icon: <PoweroffOutlined /> },
          { key: 'reset', label: 'Reset', icon: <SyncOutlined />, danger: true },
        ]
        return (
          <Dropdown
            menu={{
              items: menuItems,
              onClick: ({ key }) => {
                if (key === 'config') {
                  setConfigTarget(record)
                  configForm.setFieldsValue({ zone: record.zone, description: record.description ?? '' })
                } else if (key === 'info') {
                  setInfoTarget(record)
                } else if (key === 'services') {
                  navigate(`/services?host=${record.name}`)
                } else {
                  actionMutation.mutate({ name: record.name, op: key })
                }
              },
            }}
          >
            <Button size="small" icon={<MoreOutlined />}>Actions</Button>
          </Dropdown>
        )
      },
    },
  ]

  return (
    <div>
      <PageHeader
        title="Hosts"
        subtitle="Compute hosts managed by OpenVCP"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setRegisterOpen(true)}>Register Host</Button>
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
              <EmptyState title="Not available" description="The /hosts endpoint returned an error." />
            ) : (
              <EmptyState title="No hosts" description="Compute hosts will appear here." />
            ),
          }}
        />
      </Card>

      <Modal
        title="Register Host"
        open={registerOpen}
        onCancel={() => setRegisterOpen(false)}
        onOk={() => registerForm.submit()}
        confirmLoading={registerMutation.isPending}
        okText="Register"
        width={480}
      >
        <Form form={registerForm} layout="vertical" onFinish={(values) => registerMutation.mutate(values)}>
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Host name is required' }]}>
            <Input placeholder="Host server name" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="ip" label="Management IP" rules={[{ required: true, message: 'IP is required' }]} initialValue="10.124.0.1" style={{ flex: 1 }}>
              <Input placeholder="e.g. 10.124.0.1" />
            </Form.Item>
            <Form.Item name="port" label="Port" initialValue={8445} style={{ flex: 0.5 }}>
              <InputNumber min={1} max={65535} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="sshUser" label="SSH user" initialValue="root" style={{ flex: 1 }}>
              <Input placeholder="e.g. root" />
            </Form.Item>
            <Form.Item name="authType" label="Authentication" initialValue="ssh-key" style={{ flex: 1 }}>
              <Select options={[{ label: 'SSH key', value: 'ssh-key' }, { label: 'Password', value: 'password' }]} />
            </Form.Item>
          </Space>
          <Form.Item
            name="authSecret"
            label={registerAuthType === 'password' ? 'Password' : 'SSH private key'}
          >
            {registerAuthType === 'password' ? (
              <Input.Password placeholder="Host SSH password" />
            ) : (
              <Input.TextArea rows={3} placeholder="Paste the SSH private key used to connect" />
            )}
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="zone" label="Zone" initialValue="default" style={{ flex: 1 }}>
              <Input placeholder="e.g. default" />
            </Form.Item>
            <Form.Item name="description" label="Description" style={{ flex: 1 }}>
              <Input placeholder="Node description" />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        title={`Config — ${configTarget?.name ?? ''}`}
        open={!!configTarget}
        onCancel={() => setConfigTarget(null)}
        onOk={() => configForm.submit()}
        confirmLoading={configMutation.isPending}
        okText="Save"
        width={480}
      >
        <Form form={configForm} layout="vertical" onFinish={(values) => configMutation.mutate(values)}>
          <Form.Item name="zone" label="Zone">
            <Input placeholder="e.g. default" />
          </Form.Item>
          <Form.Item name="description" label="Description">
            <Input placeholder="Node description" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Info — ${infoTarget?.name ?? ''}`}
        open={!!infoTarget}
        onCancel={() => setInfoTarget(null)}
        footer={null}
        width={640}
      >
        <div style={{ padding: 8 }}>
          <h4 style={{ margin: '0 0 12px', fontSize: 14, color: '#888' }}>Connection Details</h4>
          <Table
            size="small"
            pagination={false}
            rowKey="k"
            dataSource={[
              { k: 'name', label: 'Name', value: infoTarget?.name || '—' },
              { k: 'ip', label: 'Management IP', value: infoTarget?.ip || '—' },
              { k: 'port', label: 'Port', value: infoTarget?.port ? String(infoTarget.port) : '—' },
              { k: 'ssh', label: 'SSH user', value: infoTarget?.sshUser || 'root' },
              { k: 'auth', label: 'Authentication', value: infoTarget?.authType || '—' },
              { k: 'hasAuth', label: 'Credential set', value: infoTarget?.hasAuth ? 'Yes' : 'No' },
              { k: 'zone', label: 'Zone', value: infoTarget?.zone || 'default' },
              { k: 'description', label: 'Description', value: infoTarget?.description || '—' },
            ]}
            columns={[
              { title: 'Attribute', dataIndex: 'label', key: 'label', width: 180 },
              { title: 'Value', dataIndex: 'value', key: 'value' },
            ]}
          />
          <Divider style={{ margin: '16px 0' }} />
          <h4 style={{ margin: '0 0 12px', fontSize: 14, color: '#888' }}>System Information</h4>
          <Table
            size="small"
            pagination={false}
            rowKey="k"
            dataSource={[
              { k: 'osName', label: 'OS', value: infoTarget?.osName || '—' },
              { k: 'osVersion', label: 'OS version', value: infoTarget?.osVersion || '—' },
              { k: 'kernel', label: 'Kernel', value: infoTarget?.kernel || '—' },
              { k: 'cpu', label: 'CPU', value: infoTarget ? `${infoTarget.cpuCores} cores / ${infoTarget.cpuThreads} threads` : '—' },
              { k: 'memory', label: 'Memory', value: infoTarget?.memoryBytes ? `${(infoTarget.memoryBytes / 1024 / 1024 / 1024).toFixed(1)} GB` : '—' },
              { k: 'agent', label: 'Agent version', value: infoTarget?.agentVersion || '—' },
              { k: 'engine', label: 'Runtime version', value: infoTarget?.engineVersion || '—' },
              { k: 'engineStatus', label: 'Runtime status', value: infoTarget?.engineStatus || '—' },
            ]}
            columns={[
              { title: 'Attribute', dataIndex: 'label', key: 'label', width: 180 },
              { title: 'Value', dataIndex: 'value', key: 'value' },
            ]}
          />
        </div>
      </Modal>
    </div>
  )
}
