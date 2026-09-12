import { useMemo, useState } from 'react'
import { Row, Col, Card, Table, Select, Button, Input, Radio } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Legend, Brush } from 'recharts'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { instantQuery, rangeQuery, sampleNumber, RANGE_OPTIONS, type RangeKey } from '../../services/observability'

const PRESET_QUERIES = [
  { label: 'Per-instance CPU (%)', value: 'sum by (exported_instance, instance) (rate(openvcp_instance_cpu_usage_nanoseconds{status="Running"}[5m]))/1e9 / on(instance) group_left () openvcp_host_cpu_cores_total * 100' },
  { label: 'Per-instance memory (%)', value: 'openvcp_instance_memory_usage_bytes{status="Running"} / on(instance) group_left () openvcp_host_memory_bytes * 100' },
  { label: 'Instances up', value: 'openvcp_instance_info' },
  { label: 'Host CPU cores', value: 'openvcp_host_cpu_cores_total' },
  { label: 'Storage pools used (bytes)', value: 'openvcp_storage_pool_used_bytes' },
  { label: 'Volume size (bytes)', value: 'openvcp_volume_size_bytes' },
  { label: 'Image size (bytes)', value: 'openvcp_image_size_bytes' },
  { label: 'Network state', value: 'openvcp_network_state_up' },
]

const chartTooltipStyle = { background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }
const axisProps = { stroke: 'var(--ovcp-text-secondary)', tick: { fontSize: 11 } }
const CHART_COLORS = ['var(--ovcp-primary)', 'var(--ovcp-warning)', 'var(--ovcp-info)', 'var(--ovcp-success)', 'var(--ovcp-error)']

interface InstantRow {
  key: string
  labels: string
  value: string
  timestamp: string
}

export function ObservabilityMetrics() {
  const [query, setQuery] = useState(PRESET_QUERIES[0].value)
  const [range, setRange] = useState<RangeKey>('6h')

  const instantQueryResult = useQuery({
    queryKey: ['obs-explorer-instant', query],
    queryFn: () => instantQuery(query),
    enabled: query.trim().length > 0,
    retry: false,
  })

  const rangeResult = useQuery({
    queryKey: ['obs-explorer-range', query, range],
    queryFn: () => rangeQuery(query, range),
    enabled: query.trim().length > 0,
    retry: false,
  })

  const rows: InstantRow[] = useMemo(() => {
    return (instantQueryResult.data ?? []).map((s, i) => ({
      key: `${i}-${JSON.stringify(s.metric)}`,
      labels: Object.entries(s.metric).map(([k, v]) => `${k}="${v}"`).join(', '),
      value: sampleNumber(s.value) != null ? String(sampleNumber(s.value)) : 'no value',
      timestamp: s.value ? new Date(Number(s.value[0]) * 1000).toLocaleString() : '—',
    }))
  }, [instantQueryResult.data])

  const chartData = useMemo(() => {
    const byTime = new Map<number, { time: number }>()
    const series: Array<{ name: string; key: string; color: string }> = []
    for (const s of rangeResult.data ?? []) {
      const name = Object.entries(s.metric).map(([k, v]) => `${k}=${v}`).join(' ') || 'series'
      const key = series.length % CHART_COLORS.length
      series.push({ name, key: `${key}-${name}`, color: CHART_COLORS[key] })
      for (const [ts, raw] of s.values) {
        const point = byTime.get(Number(ts)) ?? { time: Number(ts) }
        const value = Number(raw)
        if (Number.isFinite(value)) {
          ;(point as Record<string, number | string>)[`s${series.length - 1}`] = value
        }
        byTime.set(Number(ts), point as { time: number })
      }
    }
    return { data: Array.from(byTime.values()).sort((a, b) => a.time - b.time) as Array<Record<string, string | number>>, series }
  }, [rangeResult.data])

  const executeNow = () => {
    instantQueryResult.refetch()
    rangeResult.refetch()
  }

  return (
    <div>
      <PageHeader title="Metrics" subtitle="Metrics" />
      <Card title="Metrics Explorer">
        <Row gutter={12} align="middle">
          <Col xs={24} lg={7}>
            <Select
              showSearch
              placeholder="Select a query preset"
              style={{ width: '100%' }}
              value={PRESET_QUERIES.some((q) => q.value === query) ? query : undefined}
              onChange={(value) => setQuery(value)}
              options={PRESET_QUERIES}
              allowClear
            />
          </Col>
          <Col xs={24} lg={9}>
            <Input
              placeholder="Custom PromQL query..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onPressEnter={executeNow}
              style={{ width: '100%' }}
              addonAfter={
                <Button type="primary" loading={instantQueryResult.isFetching} onClick={executeNow} icon={<SearchOutlined />}>
                  Execute
                </Button>
              }
            />
          </Col>
          <Col xs={24} lg={8}>
            <Radio.Group
              optionType="button"
              buttonStyle="outline"
              value={range}
              onChange={(e) => setRange(e.target.value as RangeKey)}
              options={RANGE_OPTIONS.map((o) => ({ value: o.value, label: o.value }))}
            />
          </Col>
        </Row>
      </Card>

      <Card title={`Range result — ${range}`} style={{ marginTop: 16 }}>
        {chartData.data.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
              <XAxis dataKey="time" tickFormatter={(t) => new Date(Number(t) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} {...axisProps} />
              <YAxis {...axisProps} />
              <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              {chartData.series.map((s, i) => (
                <Line key={`${s.name}-${i}`} type="monotone" dataKey={`s${i}`} name={s.name} stroke={s.color} strokeWidth={2} dot={false} connectNulls />
              ))}
              <Brush dataKey="time" height={24} tickFormatter={(t) => new Date(Number(t) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} stroke="var(--ovcp-primary)" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState title="No series in range" description="Run a query that returns time series over the selected range." />
        )}
      </Card>

      <Card title="Instant result" style={{ marginTop: 16 }}>
        <Table
          dataSource={rows}
          loading={instantQueryResult.isLoading}
          rowKey="key"
          pagination={{ pageSize: 20 }}
          locale={{
            emptyText: <EmptyState title="No results" description="No series matched the query." />,
          }}
          columns={[
            { title: 'Labels', dataIndex: 'labels', key: 'labels' },
            { title: 'Value', dataIndex: 'value', key: 'value', width: 160 },
            { title: 'Timestamp', dataIndex: 'timestamp', key: 'timestamp', width: 200 },
          ]}
        />
      </Card>
    </div>
  )
}