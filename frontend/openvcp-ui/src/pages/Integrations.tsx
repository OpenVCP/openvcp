import { useState, useEffect } from 'react'
import { Card, Table, Tag, Button, Space, Modal, Form, Input, Tooltip, message, Popconfirm } from 'antd'
import { PlusOutlined, ReloadOutlined, DeleteOutlined, CheckCircleOutlined, SyncOutlined, SettingOutlined, EyeOutlined } from '@ant-design/icons'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface DatastoreUsage {
  store: string
  total?: number
  used?: number
  avail?: number
  usage?: { total?: number; used?: number; avail?: number }
}

interface TestDetail {
  version?: string
  datastore?: string
  datastoreMatchesConfig?: boolean
  error?: string
  datastores?: DatastoreUsage[]
}

interface Integration {
  id: string
  name: string
  type: string
  endpoint: string
  status: string
  pbsServer?: string
  pbsUser?: string
  pbsDatastore?: string
  pbsFingerprint?: string
  pbsSecretSet?: boolean
  lastTestedAt?: string
}

const statusColors: Record<string, string> = {
  connected: 'success',
  disconnected: 'default',
  error: 'error',
}

function formatBytes(bytes?: number) {
  if (bytes == null) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(1)} ${units[i]}`
}

interface ExtendedIntegration extends Integration {
  testDetail?: TestDetail
}

const TEST_DETAIL_STORAGE_KEY = 'openvcp-pbs-test-detail'

function loadTestDetailFromStorage(): Record<string, TestDetail> {
  try {
    const stored = localStorage.getItem(TEST_DETAIL_STORAGE_KEY)
    if (stored) return JSON.parse(stored)
  } catch {
    return {}
  }
  return {}
}

function saveTestDetailToStorage(detail: Record<string, TestDetail>) {
  try {
    localStorage.setItem(TEST_DETAIL_STORAGE_KEY, JSON.stringify(detail))
  } catch {
    return
  }
}

export function Integrations() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Integration | null>(null)
  const [testDetail, setTestDetail] = useState<Record<string, TestDetail>>(() => loadTestDetailFromStorage())
  const [form] = Form.useForm()
  const [loadingDatastores, setLoadingDatastores] = useState<Record<string, boolean>>({})

  useEffect(() => {
    saveTestDetailToStorage(testDetail)
  }, [testDetail])

  const { data, isLoading, error } = useQuery<ExtendedIntegration[]>({
    queryKey: ['integrations'],
    queryFn: async () => {
      const response = await api.get('/integrations')
      return (response.data?.data ?? []) as ExtendedIntegration[]
    },
    refetchInterval: 15000,
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['integrations'] })

  const createMutation = useMutation({
    mutationFn: (values: any) => api.post('/integrations', values),
    onSuccess: () => {
      message.success('PBS integration added')
      setCreateOpen(false)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Create failed'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/integrations/${id}`),
    onSuccess: () => {
      message.success('PBS integration removed')
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Delete failed'),
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, values }: { id: string; values: any }) => api.put(`/integrations/${id}`, values),
    onSuccess: () => {
      message.success('PBS integration updated')
      setCreateOpen(false)
      setEditing(null)
      form.resetFields()
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.message || 'Update failed'),
  })

  const testMutation = useMutation({
    mutationFn: (id: string) => api.post(`/integrations/${id}/test`),
    onSuccess: (resp: any, id: string) => {
      const detail = (resp.data?.detail ?? {}) as TestDetail
      if (detail.error) {
        message.error((detail.error as string).slice(0, 300))
      } else {
        message.success('Connection OK — PBS version ' + (detail.version ?? '?'))
      }
      setTestDetail((prev) => ({ ...prev, [id]: detail }))
      invalidate()
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Test failed'),
  })

  const fetchDatastoresMutation = useMutation({
    mutationFn: (id: string) => api.get(`/integrations/${id}/datastores`),
    onSuccess: (resp: any, id: string) => {
      const stores = (resp.data?.data ?? []) as DatastoreUsage[]
      const detail: TestDetail = { datastores: stores }
      setTestDetail((prev) => ({ ...prev, [id]: detail }))
      message.success('Datastores loaded')
    },
    onError: (e: any) => message.error(e?.response?.data?.detail || e?.response?.data?.message || e?.message || 'Failed to load datastores'),
    onSettled: (_data, _error, id) => {
      setLoadingDatastores(prev => ({ ...prev, [id]: false }))
    },
  })

  const columns: ColumnType<ExtendedIntegration>[] = [
    { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 80, render: () => <Tag color="blue">PBS</Tag> },
    { title: 'PBS Server', dataIndex: 'pbsServer', key: 'pbsServer', width: 160 },
    { title: 'User', dataIndex: 'pbsUser', key: 'pbsUser', width: 140 },
    { title: 'Datastore', dataIndex: 'pbsDatastore', key: 'pbsDatastore', width: 130, render: (v: string) => v || '—' },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (s: string) => <Tag color={statusColors[s] || 'default'}>{s}</Tag>,
    },
    {
      title: 'API Token',
      dataIndex: 'pbsSecretSet',
      key: 'pbsSecretSet',
      width: 100,
      render: (v?: boolean) =>
        v ? (
          <Tooltip title="API token configured"><CheckCircleOutlined style={{ color: 'var(--ovcp-success)' }} /></Tooltip>
        ) : (
          <Tag color="warning">missing</Tag>
        ),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            icon={<SettingOutlined />}
            onClick={() => {
              setEditing(record)
              form.setFieldsValue({
                name: record.name,
                endpoint: record.endpoint,
                pbsServer: record.pbsServer,
                pbsUser: record.pbsUser,
                pbsDatastore: record.pbsDatastore,
                pbsFingerprint: record.pbsFingerprint,
                pbsApiToken: '',
                pbsSecret: '',
              })
              setCreateOpen(true)
            }}
          >
            Edit
          </Button>
          <Button size="small" icon={<SyncOutlined />} loading={testMutation.isPending} onClick={() => testMutation.mutate(record.id)} disabled={testMutation.isPending}>
            Test
          </Button>
          <Button
            size="small"
            icon={<EyeOutlined />}
            loading={fetchDatastoresMutation.isPending || loadingDatastores[record.id]}
            onClick={() => {
              setLoadingDatastores(prev => ({ ...prev, [record.id]: true }))
              fetchDatastoresMutation.mutate(record.id)
            }}
            disabled={fetchDatastoresMutation.isPending || loadingDatastores[record.id]}
          >
            View Datastores
          </Button>
          <Popconfirm title="Remove PBS integration?" onConfirm={() => deleteMutation.mutate(record.id)}>
            <Button size="small" type="default" danger icon={<DeleteOutlined />}>Remove</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ]

  const usedPct = (u?: { total?: number; used?: number; avail?: number }) => {
    if (u?.used != null && u?.total) return (u.used / u.total) * 100
    return undefined
  }

  return (
    <div>
      <PageHeader
        title="Integrations"
        subtitle="Proxmox Backup Server (PBS) connections as an external backup target"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => invalidate()}>Refresh</Button>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setCreateOpen(true); }}>Add PBS</Button>
          </Space>
        }
      />
      <Card>
        <Table
          columns={columns}
          dataSource={(data ?? []).map((r) => ({ ...r, testDetail: testDetail[r.id] }))}
          loading={isLoading || testMutation.isPending}
          rowKey="id"
          pagination={{ pageSize: 20 }}
          expandable={{
            expandedRowRender: (record) => {
              const stores = record.testDetail?.datastores ?? []
              const hasTestDetail = !!record.testDetail
              return (
                <div style={{ padding: '8px 16px' }}>
                  {record.testDetail?.error ? (
                    <Tag color="error">Test failed: {(record.testDetail.error as string).slice(0, 400)}</Tag>
                  ) : null}
                  {hasTestDetail && record.testDetail?.version ? (
                    <Space style={{ marginBottom: 8 }}>
                      <Tag color="blue">PBS {record.testDetail.version}</Tag>
                      <Tag color={record.testDetail.datastoreMatchesConfig ? 'success' : 'warning'}>
                        datastore {record.testDetail.datastore ?? '—'}
                      </Tag>
                    </Space>
                  ) : (
                    <Space style={{ marginBottom: 8 }}>
                      <Tag color="gray">Configured: {record.pbsServer ?? '—'}</Tag>
                      <Tag color={record.pbsDatastore ? 'success' : 'warning'}>
                        target datastore: {record.pbsDatastore ?? '—'}
                      </Tag>
                    </Space>
                  )}
                  <Table
                    size="small"
                    rowKey="store"
                    dataSource={stores}
                    pagination={false}
                    locale={{ emptyText: <EmptyState title="No datastores loaded" description={hasTestDetail ? 'No datastores found on PBS.' : 'Click "View Datastores" or "Test" to fetch PBS datastores.'} /> }}
                    columns={[
                      { title: 'Datastore', dataIndex: 'store', key: 'store', width: 180 },
                      {
                        title: 'Total',
                        key: 'total',
                        width: 140,
                        render: (_, u) => (u.usage?.total != null ? formatBytes(u.usage.total) : formatBytes(u.total)),
                      },
                      {
                        title: 'Used',
                        key: 'used',
                        width: 140,
                        render: (_, u) => (u.usage?.used != null ? formatBytes(u.usage.used) : formatBytes(u.used)),
                      },
                      {
                        title: 'Available',
                        key: 'avail',
                        width: 140,
                        render: (_, u) => (u.usage?.avail != null ? formatBytes(u.usage.avail) : formatBytes(u.avail)),
                      },
                      {
                        title: 'Used (%)',
                        key: 'pct',
                        width: 100,
                        render: (_, u) => {
                          const pct = usedPct(u.usage ?? u)
                          return pct != null ? `${pct.toFixed(1)}%` : '—'
                        },
                      },
                    ]}
                  />
                </div>
              )
            },
          }}
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /integrations endpoint returned an error." />
            ) : (
              <EmptyState title="No PBS integrations" description="Add a Proxmox Backup Server connection to use it as an external backup tool." />
            ),
          }}
        />
      </Card>

      <Modal
        title={editing ? 'Edit Proxmox Backup Server' : 'Add Proxmox Backup Server'}
        open={createOpen}
        onCancel={() => { setCreateOpen(false); setEditing(null); }}
        onOk={() => form.submit()}
        confirmLoading={editing ? updateMutation.isPending : createMutation.isPending}
        okText={editing ? 'Save' : 'Add'}
        width={620}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={(values) =>
            editing ? updateMutation.mutate({ id: editing.id, values }) : createMutation.mutate(values)
          }
        >
          <Form.Item name="name" label="Name" rules={[{ required: true, message: 'Enter a name' }]}>
            <Input placeholder="e.g. pbs-backup" />
          </Form.Item>
          <Form.Item name="endpoint" label="API Endpoint" rules={[{ required: true, message: 'Enter PBS API endpoint' }]}>
            <Input placeholder="https://pbs.example.com:8007" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }}>
            <Form.Item name="pbsServer" label="PBS Server" rules={[{ required: true, message: 'Enter PBS server' }]} style={{ flex: 1 }}>
              <Input placeholder="pbs.example.com" />
            </Form.Item>
            <Form.Item name="pbsDatastore" label="Datastore" rules={[{ required: true, message: 'Enter datastore name' }]} style={{ flex: 1 }}>
              <Input placeholder="backup" />
            </Form.Item>
          </Space>
          <Form.Item name="pbsUser" label="User" rules={[{ required: true, message: 'Enter PBS user' }]}>
            <Input placeholder="root@pam" />
          </Form.Item>
          <Form.Item name="pbsApiToken" label="API Token ID" rules={[{ required: true, message: 'Enter token ID' }]}>
            <Input placeholder="root@pam!token-name" />
          </Form.Item>
          <Form.Item name="pbsSecret" label={editing ? 'API Token Secret (blank keeps stored)' : 'API Token Secret'} rules={editing ? [] : [{ required: true, message: 'Enter token secret' }]}>
            <Input.Password placeholder="token secret" />
          </Form.Item>
          <Form.Item name="pbsFingerprint" label="Fingerprint (SHA256, optional)">
            <Input placeholder="ca:xx:xx:..." />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
