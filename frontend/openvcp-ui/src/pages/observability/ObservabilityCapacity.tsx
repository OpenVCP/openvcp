import { useMemo } from 'react'
import { Row, Col, Card, Statistic, Table, Tag } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Legend, Brush } from 'recharts'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import {
  listInstances,
  listRepositories,
  instantQuery,
  rangeQuery,
  sampleNumber,
  formatBytes,
  type RangeKey,
} from '../../services/observability'

const chartTooltipStyle = { background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }
const axisProps = { stroke: 'var(--ovcp-text-secondary)', tick: { fontSize: 11 } }
const CHART_COLORS = ['var(--ovcp-primary)', 'var(--ovcp-warning)', 'var(--ovcp-info)', 'var(--ovcp-success)', 'var(--ovcp-error)']

export function ObservabilityCapacity() {
  const range: RangeKey = '24h'

  const repositories = useQuery({
    queryKey: ['obs-repositories'],
    queryFn: listRepositories,
    refetchInterval: 30000,
  })

  const instances = useQuery({
    queryKey: ['obs-instances'],
    queryFn: listInstances,
    refetchInterval: 30000,
  })

  const poolQuery = 'openvcp_storage_pool_used_bytes'
  const poolTrend = useQuery({
    queryKey: ['obs-pool-trend', range],
    queryFn: () => rangeQuery(poolQuery, range),
    refetchInterval: 30000,
  })

  const totalUsed = useQuery({
    queryKey: ['obs-total-used'],
    queryFn: () => instantQuery('sum(openvcp_storage_pool_used_bytes)'),
    refetchInterval: 30000,
  })

  const currentCpu = useQuery({
    queryKey: ['obs-current-cpu'],
    queryFn: () => instantQuery('rate(openvcp_instance_cpu_usage_nanoseconds[5m])/1e9'),
    refetchInterval: 30000,
  })

  const currentMem = useQuery({
    queryKey: ['obs-current-mem'],
    queryFn: () => instantQuery('openvcp_instance_memory_usage_bytes/1048576'),
    refetchInterval: 30000,
  })

  const repos = repositories.data ?? []
  const totalUsedValue = sampleNumber(totalUsed.data?.[0]?.value)

  const chartData = useMemo(() => {
    const byTime = new Map<number, Record<string, number | string>>()
    const series: Array<{ name: string; dataKey: string; color: string }> = []
    for (const s of poolTrend.data ?? []) {
      const name = s.metric.pool ?? 'unknown'
      const idx = series.length
      series.push({ name, dataKey: `p${idx}`, color: CHART_COLORS[idx % CHART_COLORS.length] })
      for (const [ts, raw] of s.values) {
        const point = byTime.get(Number(ts)) ?? { time: Number(ts) }
        const value = Number(raw)
        if (Number.isFinite(value)) {
          point[`p${idx}`] = value
        }
        byTime.set(Number(ts), point)
      }
    }
    const data = Array.from(byTime.values())
      .sort((a, b) => Number(a.time) - Number(b.time))
      .map((p) => ({
        ...p,
        time: Number(p.time),
        ...Object.fromEntries(Object.entries(p).filter(([k]) => k === 'time' || Number.isFinite(Number(p[k])))),
      }))
    return { data, series }
  }, [poolTrend.data])

  const instanceRows = useMemo(() => {
    const cpuByInst = new Map<string, number>()
    const memByInst = new Map<string, number>()
    for (const s of currentCpu.data ?? []) {
      const v = sampleNumber(s.value)
      if (v != null) cpuByInst.set(s.metric.instance ?? '', v)
    }
    for (const s of currentMem.data ?? []) {
      const v = sampleNumber(s.value)
      if (v != null) memByInst.set(s.metric.instance ?? '', v)
    }
    return (instances.data ?? []).map((inst) => ({
      key: inst.name,
      name: inst.name,
      type: inst.type,
      cpu: cpuByInst.get(inst.name) ?? null,
      memoryMiB: memByInst.get(inst.name) ?? null,
    }))
  }, [instances.data, currentCpu.data, currentMem.data])

  return (
    <div>
      <PageHeader title="Capacity" subtitle="Real storage and workload capacity telemetry." />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Repositories" value={repos.length} valueStyle={{ color: 'var(--ovcp-primary)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Storage Used" value={totalUsedValue != null ? formatBytes(totalUsedValue) : '—'} valueStyle={{ color: 'var(--ovcp-warning)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Instances Monitored" value={instances.data?.length ?? '—'} valueStyle={{ color: 'var(--ovcp-info)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Pools with Data" value={chartData.series.length} valueStyle={{ color: 'var(--ovcp-success)' }} />
          </Card>
        </Col>
      </Row>

      <Card title={`Storage pool usage (bytes) — last ${range}`} style={{ marginTop: 16 }}>
        {chartData.data.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={chartData.data}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
              <XAxis dataKey="time" tickFormatter={(t) => new Date(Number(t) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} {...axisProps} />
              <YAxis tickFormatter={(v: number) => formatBytes(v)} {...axisProps} />
              <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} formatter={(value) => formatBytes(Number(value))} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {chartData.series.map((s, i) => (
                <Line key={`${s.name}-${i}`} type="monotone" dataKey={s.dataKey} name={s.name} stroke={s.color} strokeWidth={2} dot={false} connectNulls />
              ))}
              <Brush dataKey="time" height={24} tickFormatter={(t) => new Date(Number(t) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} stroke="var(--ovcp-primary)" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState title="No data yet" description="Storage pool usage will appear as the agent reports data." />
        )}
      </Card>

      <Card title="Repositories" style={{ marginTop: 16 }}>
        <Table
          dataSource={repos}
          rowKey="name"
          pagination={false}
          locale={{
            emptyText: <EmptyState title="No repositories" description="No storage repository telemetry collected yet." />,
          }}
          columns={[
            { title: 'Pool', dataIndex: 'name', key: 'name', width: 200 },
            { title: 'Driver', dataIndex: 'driver', key: 'driver', width: 140, render: (d: string) => <Tag>{d}</Tag> },
            {
              title: 'Used',
              dataIndex: 'used_bytes',
              key: 'used_bytes',
              render: (v: number) => formatBytes(v),
            },
          ]}
        />
      </Card>

      <Card title="Workload resource usage (current)" style={{ marginTop: 16 }}>
        <Table
          dataSource={instanceRows}
          rowKey="key"
          pagination={false}
          locale={{
            emptyText: <EmptyState title="No instances" description="No instance telemetry collected yet." />,
          }}
          columns={[
            { title: 'Instance', dataIndex: 'name', key: 'name' },
            { title: 'Type', dataIndex: 'type', key: 'type', width: 140, render: (t: string) => <Tag color={t === 'vm' ? 'blue' : 'green'}>{t}</Tag> },
            { title: 'CPU (cores)', dataIndex: 'cpu', key: 'cpu', width: 140, render: (v: number | null) => (v == null ? '—' : v.toFixed(2)) },
            { title: 'Memory (GiB)', dataIndex: 'memoryMiB', key: 'memoryMiB', width: 160, render: (v: number | null) => (v == null ? '—' : `${(v / 1024).toFixed(2)} GiB`) },
          ]}
        />
      </Card>
    </div>
  )
}