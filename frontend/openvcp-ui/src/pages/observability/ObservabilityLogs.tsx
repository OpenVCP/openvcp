import { useState } from 'react'
import { Card, Table, Tag, Select, Input, Space } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../../services/api'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

interface LogEntry {
  id: string
  timestamp: string
  level: string
  source: string
  message: string
}

const levelColors: Record<string, string> = {
  DEBUG: 'default',
  INFO: 'info',
  WARN: 'warning',
  ERROR: 'error',
  TRACE: 'default',
}

const levelOptions = ['DEBUG', 'INFO', 'WARN', 'ERROR', 'TRACE'].map((l) => ({ label: l, value: l }))

export function ObservabilityLogs() {
  const [level, setLevel] = useState<string>()
  const [source, setSource] = useState<string>()
  const [search, setSearch] = useState<string>()

  const { data, isLoading, error } = useQuery<LogEntry[]>({
    queryKey: ['obs-logs', level, source],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '200' })
      if (level) params.set('level', level)
      const response = await api.get(`/logs?${params.toString()}`)
      const payload = response.data?.data ?? response.data
      return Array.isArray(payload) ? (payload as LogEntry[]) : []
    },
    refetchInterval: 15000,
  })

  const sources = Array.from(new Set((data ?? []).map((l) => l.source).filter(Boolean)))
  const filtered = (data ?? []).filter((l) => {
    if (source && l.source && l.source !== source) return false
    if (search && !(l.message ?? '').toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const columns: ColumnType<LogEntry>[] = [
    {
      title: 'Timestamp',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 200,
      render: (ts: string) => (ts ? new Date(ts).toLocaleString() : '—'),
    },
    {
      title: 'Level',
      dataIndex: 'level',
      key: 'level',
      width: 100,
      render: (lv: string) => <Tag color={levelColors[lv] || 'default'}>{lv}</Tag>,
    },
    { title: 'Source', dataIndex: 'source', key: 'source', width: 180 },
    {
      title: 'Message',
      dataIndex: 'message',
      key: 'message',
      render: (msg: string) => (
        <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{msg}</span>
      ),
    },
  ]

  return (
    <div>
      <PageHeader title="Logs" subtitle="Application and platform log entries collected centrally." />
      <Card>
        <Space style={{ marginBottom: 16 }} wrap>
          <Select
            allowClear
            placeholder="All levels"
            style={{ width: 160 }}
            options={levelOptions}
            value={level}
            onChange={setLevel}
          />
          <Select
            allowClear
            showSearch
            placeholder="All sources"
            style={{ width: 200 }}
            options={sources.map((s) => ({ label: s, value: s }))}
            value={source}
            onChange={setSource}
          />
          <Input.Search
            placeholder="Search message..."
            allowClear
            style={{ width: 260 }}
            onSearch={setSearch}
          />
        </Space>
        <Table
          columns={columns}
          dataSource={filtered}
          loading={isLoading}
          rowKey="id"
          size="small"
          pagination={{ pageSize: 50 }}
          locale={{
            emptyText: error ? (
              <EmptyState
                title="Logs not available"
                description="Unable to load log entries from the platform."
              />
            ) : (
              <EmptyState title="No logs" description="Platform log entries will appear here as they are written." />
            ),
          }}
        />
      </Card>
    </div>
  )
}