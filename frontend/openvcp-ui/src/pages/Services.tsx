import { useState } from 'react'
import { Table, Button, Space, Tag, Popconfirm, message } from 'antd'
import { ReloadOutlined, CaretRightOutlined, PauseOutlined, SyncOutlined, CheckCircleOutlined, CloseCircleOutlined, PoweroffOutlined, ArrowLeftOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useSearchParams, Link } from 'react-router-dom'
import { api } from '../services/api'

interface ServiceInfo {
  id: string
  name: string
  component: string
  active: string
  enabled: string
  result: string
}

const activeColor: Record<string, string> = {
  active: 'success',
  inactive: 'default',
  failed: 'error',
  activating: 'processing',
  deactivating: 'processing',
  unknown: 'default',
}

const enabledColor: Record<string, string> = {
  enabled: 'green',
  disabled: 'default',
  'static': 'grey',
  'not-found': 'red',
}

export function Services() {
  const queryClient = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)
  const [searchParams] = useSearchParams()
  const hostFilter = searchParams.get('host')

  const services = useQuery<ServiceInfo[]>({
    queryKey: ['services', hostFilter],
    queryFn: async () => {
      const url = hostFilter ? `/services?host=${encodeURIComponent(hostFilter)}` : '/services'
      const response = await api.get(url)
      return (response.data?.data ?? []) as ServiceInfo[]
    },
  })

  const runAction = useMutation({
    mutationFn: ({ name, action }: { name: string; action: string }) =>
      api.post(`/services/${name}/${action}`),
    onSuccess: () => {
      message.success('Command executed')
      queryClient.invalidateQueries({ queryKey: ['services', hostFilter] })
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Command failed'),
  })

  const refresh = async () => {
    setRefreshing(true)
    await queryClient.invalidateQueries({ queryKey: ['services', hostFilter] })
    setRefreshing(false)
  }

  const columns = [
    { title: 'Service', dataIndex: 'name', key: 'name', width: 180, render: (n: string) => <b>{n}</b> },
    { title: 'Component', dataIndex: 'component', key: 'component', width: 260 },
    {
      title: 'Status',
      dataIndex: 'active',
      key: 'active',
      width: 110,
      render: (s: string) => <Tag color={activeColor[s] || 'default'}>{s}</Tag>,
    },
    {
      title: 'Result',
      dataIndex: 'result',
      key: 'result',
      width: 90,
      render: (r: string) => (
        <Tag color={r === 'success' ? 'green' : r === 'exit-code' ? 'red' : r === 'signal' ? 'volcano' : 'default'}>{r}</Tag>
      ),
    },
    {
      title: 'Boot',
      dataIndex: 'enabled',
      key: 'enabled',
      width: 90,
      render: (e: string) => <Tag color={enabledColor[e] || 'default'}>{e}</Tag>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 320,
      render: (_: unknown, record: ServiceInfo) => (
        <Space wrap>
          <Button size="small" type="primary" ghost icon={<CaretRightOutlined />}
            disabled={record.active === 'active'}
            onClick={() => runAction.mutate({ name: record.name, action: 'start' })}>
            Start
          </Button>
          <Button size="small" icon={<PauseOutlined />}
            disabled={record.active !== 'active'}
            onClick={() => runAction.mutate({ name: record.name, action: 'stop' })}>
            Stop
          </Button>
          <Button size="small" icon={<SyncOutlined />}
            onClick={() => runAction.mutate({ name: record.name, action: 'restart' })}>
            Restart
          </Button>
          <Popconfirm title={`${record.enabled === 'enabled' ? 'Disable' : 'Enable'} ${record.name} at boot?`}
            onConfirm={() => runAction.mutate({ name: record.name, action: record.enabled === 'enabled' ? 'disable' : 'enable' })}>
            <Button size="small"
              icon={record.enabled === 'enabled' ? <CloseCircleOutlined /> : <CheckCircleOutlined />}>
              {record.enabled === 'enabled' ? 'Disable' : 'Enable'}
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0 }}>Services</h2>
          <span style={{ color: '#888' }}>
Systemd services of the OpenVCP platform, including networking, storage, control plane, compute, routing, and firewall components.
</span>
        </div>
        {hostFilter && (
          <Space size={8}>
            <Tag color="blue">
              Filtering by host: <b>{hostFilter}</b>
            </Tag>
            <Link to="/services">
              <Button icon={<ArrowLeftOutlined />}>All Services</Button>
            </Link>
          </Space>
        )}
        <Button icon={<ReloadOutlined spin={refreshing} />} onClick={refresh}>Refresh</Button>
      </div>

      {services.data?.length === 0 && (
        <p style={{ color: '#888' }}>
          <PoweroffOutlined /> No services found. Start a provisioning unit first.
        </p>
      )}

      <Table<ServiceInfo>
        loading={services.isLoading}
        dataSource={services.data}
        columns={columns}
        rowKey="id"
        pagination={false}
        size="small"
      />
    </div>
  )
}