import { useMemo, useState } from 'react'
import { Card, Table, Tag, Input, Button, Space, Select } from 'antd'
import { ReloadOutlined, SearchOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface AuditEntry {
  id: string
  actor: string
  action: string
  resource: string
  outcome: string
  timestamp: string
}

const outcomeColors: Record<string, string> = {
  SUCCESS: 'success',
  SUCCESSFUL: 'success',
  FAILED: 'error',
  FAILURE: 'error',
  DENIED: 'error',
  INFO: 'default',
}

export function Audit() {
  const [search, setSearch] = useState('')
  const [outcome, setOutcome] = useState<string>('all')

  const { data, isLoading, error, refetch } = useQuery<AuditEntry[]>({
    queryKey: ['audit'],
    queryFn: async () => {
      const response = await api.get('/audit', { params: { limit: 200 } })
      return (response.data?.data ?? []) as AuditEntry[]
    },
    refetchInterval: 15000,
  })

  const rows = useMemo(() => {
    let r = data ?? []
    if (outcome !== 'all') r = r.filter((e) => e.outcome === outcome)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      r = r.filter((e) =>
        [e.actor, e.action, e.resource].some((v) => (v || '').toLowerCase().includes(q)),
      )
    }
    return r
  }, [data, search, outcome])

  const columns: ColumnType<AuditEntry>[] = [
    { title: 'Timestamp', dataIndex: 'timestamp', key: 'timestamp', width: 220, render: (v: string) => v ? new Date(v).toLocaleString() : '-' },
    { title: 'Actor', dataIndex: 'actor', key: 'actor', width: 160 },
    { title: 'Action', dataIndex: 'action', key: 'action', width: 160 },
    { title: 'Resource', dataIndex: 'resource', key: 'resource', ellipsis: true },
    {
      title: 'Outcome',
      dataIndex: 'outcome',
      key: 'outcome',
      width: 110,
      render: (o: string) => <Tag color={outcomeColors[o?.toUpperCase()] || 'default'}>{o || '-'}</Tag>,
    },
  ]

  return (
    <div>
      <PageHeader
        title="Audit"
        subtitle="Audit trail and security events"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()}>Refresh</Button>
          </Space>
        }
      />
      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Input
            placeholder="Search actor, action, resource..."
            prefix={<SearchOutlined />}
            allowClear
            style={{ width: 280 }}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            value={outcome}
            onChange={setOutcome}
            style={{ width: 160 }}
            options={[
              { value: 'all', label: 'All outcomes' },
              { value: 'SUCCESS', label: 'Success' },
              { value: 'FAILED', label: 'Failed' },
              { value: 'DENIED', label: 'Denied' },
            ]}
          />
        </Space>
        <Table
          columns={columns}
          dataSource={rows}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 50 }}
          size="small"
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /audit endpoint returned an error." />
            ) : (
              <EmptyState title="No audit entries" description="No audit events have been recorded yet." />
            ),
          }}
        />
      </Card>
    </div>
  )
}