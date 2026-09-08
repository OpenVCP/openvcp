import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Dropdown, Modal, Form, Input, message } from 'antd'
import { PlusOutlined, MoreOutlined, ReloadOutlined, SettingOutlined, InfoCircleOutlined, PoweroffOutlined, SyncOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Host {
  id: string
  name: string
  status: string
  cpuCores: number
  cpuThreads: number
  memoryBytes: number
  zone: string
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
  const [configTarget, setConfigTarget] = useState<Host | null>(null)
  const [infoTarget, setInfoTarget] = useState<Host | null>(null)
  const [configForm] = Form.useForm()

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
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Save failed'),
  })

  const columns: ColumnType<Host>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 180 },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (status: string) => <Tag color={statusColors[status] || 'default'}>{status}</Tag> },
    { title: 'Runtime', dataIndex: 'engineStatus', key: 'engineStatus', width: 100, render: (status: string) => <Tag color={engineColors[status] || 'default'}>{status}</Tag> },
    { title: 'Zone', dataIndex: 'zone', key: 'zone', width: 100 },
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
                  configForm.setFieldsValue({ zone: record.zone, description: record.zone })
                } else if (key === 'info') {
                  setInfoTarget(record)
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
            <Button type="primary" size="small" icon={<PlusOutlined />}>Register Host</Button>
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
        width={560}
      >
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
            { k: 'agent', label: 'Agent', value: infoTarget?.agentVersion || '—' },
            { k: 'engine', label: 'Runtime', value: infoTarget?.engineVersion || '—' },
          ]}
          columns={[
            { title: 'Attribute', dataIndex: 'label', key: 'label', width: 160 },
            { title: 'Value', dataIndex: 'value', key: 'value' },
          ]}
        />
      </Modal>
    </div>
  )
}
