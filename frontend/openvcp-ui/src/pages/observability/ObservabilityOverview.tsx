import { useMemo, useState } from 'react'
import { Row, Col, Card, Statistic, Select, Radio, Table, Tag, Space } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Legend, Brush } from 'recharts'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import {
  listInstances,
  instantQuery,
  rangeQuery,
  rangeParams,
  sampleNumber,
  formatBytes,
  RANGE_OPTIONS,
  type SeriesSample,
  type RangeKey,
} from '../../services/observability'

interface ChartPoint {
  time: number
  [key: string]: number | string
}

const CHART_COLORS = ['var(--ovcp-primary)', 'var(--ovcp-warning)', 'var(--ovcp-info)', 'var(--ovcp-success)', 'var(--ovcp-error)']

function buildChartData(samples: SeriesSample[]): ChartPoint[] {
  const byTime = new Map<number, ChartPoint>()
  for (const series of samples) {
    const name = series.metric.instance ?? 'unknown'
    for (const [ts, raw] of series.values) {
      const point = byTime.get(Number(ts)) ?? { time: Number(ts) }
      const value = Number(raw)
      if (Number.isFinite(value)) {
        point[name] = value
      }
      byTime.set(Number(ts), point)
    }
  }
  return Array.from(byTime.values()).sort((a, b) => a.time - b.time)
}

function axisTick(time: number) {
  return new Date(time * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function UsageCharts({ selected, range }: { selected: string; range: RangeKey }) {
  const instanceFilter = selected === 'all' ? '' : `{instance="${selected}"}`
  const window = rangeParams(range).window

  const cpuQuery = `sum by (instance) (rate(openvcp_instance_cpu_usage_nanoseconds${instanceFilter}[${window}]))/1e9`
  const memQuery = `openvcp_instance_memory_usage_bytes${instanceFilter}/1048576`

  const cpuResult = useQuery({
    queryKey: ['obs-cpu-range', cpuQuery, range],
    queryFn: () => rangeQuery(cpuQuery, range),
    refetchInterval: 30000,
  })

  const memResult = useQuery({
    queryKey: ['obs-mem-range', memQuery, range],
    queryFn: () => rangeQuery(memQuery, range),
    refetchInterval: 30000,
  })

  const cpuData = useMemo(() => buildChartData(cpuResult.data ?? []), [cpuResult.data])
  const memData = useMemo(() => buildChartData(memResult.data ?? []), [memResult.data])

  const cpuSeries = useMemo(() => cpuData.length > 0 ? Object.keys(cpuData[0]).filter((k) => k !== 'time') : [], [cpuData])
  const memSeries = useMemo(() => memData.length > 0 ? Object.keys(memData[0]).filter((k) => k !== 'time') : [], [memData])

  const chartTooltipStyle = { background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }
  const axisProps = { stroke: 'var(--ovcp-text-secondary)', tick: { fontSize: 11 } }

  return (
    <>
      <Card title="CPU usage (cores)" style={{ marginBottom: 16 }}>
        {cpuData.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={cpuData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
              <XAxis dataKey="time" tickFormatter={axisTick} {...axisProps} />
              <YAxis {...axisProps} />
              <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {cpuSeries.map((name, i) => (
                <Line key={name} type="monotone" dataKey={name} name={name} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} dot={false} connectNulls />
              ))}
              <Brush dataKey="time" height={24} tickFormatter={axisTick} stroke="var(--ovcp-primary)" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState title="No metrics yet" description="CPU usage will appear as the agent reports data." />
        )}
      </Card>

      <Card title="Memory usage (MiB)">
        {memData.length > 0 ? (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={memData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
              <XAxis dataKey="time" tickFormatter={axisTick} {...axisProps} />
              <YAxis {...axisProps} />
              <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {memSeries.map((name, i) => (
                <Line key={name} type="monotone" dataKey={name} name={name} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} dot={false} connectNulls />
              ))}
              <Brush dataKey="time" height={24} tickFormatter={axisTick} stroke="var(--ovcp-primary)" />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState title="No metrics yet" description="Memory usage will appear as the agent reports data." />
        )}
      </Card>
    </>
  )
}

export function ObservabilityOverview() {
  const [selected, setSelected] = useState('all')
  const [range, setRange] = useState<RangeKey>('6h')

  const instancesQuery = useQuery({
    queryKey: ['obs-instances'],
    queryFn: listInstances,
    refetchInterval: 30000,
  })

  const counters = useQuery({
    queryKey: ['obs-summary'],
    queryFn: async () => {
      const [total, running, cores, storageRaw] = await Promise.all([
        instantQuery('count(openvcp_instance_info)'),
        instantQuery('count(openvcp_instance_info{status="Running"})'),
        instantQuery('openvcp_host_cpu_cores_total'),
        instantQuery('sum(openvcp_storage_pool_used_bytes)'),
      ])
      return {
        total: sampleNumber(total[0]?.value),
        running: sampleNumber(running[0]?.value),
        cores: sampleNumber(cores[0]?.value),
        storageBytes: sampleNumber(storageRaw[0]?.value),
      }
    },
    refetchInterval: 30000,
  })

  const currentCpu = useQuery({
    queryKey: ['obs-instances-current-cpu'],
    queryFn: () => instantQuery('rate(openvcp_instance_cpu_usage_nanoseconds[5m])/1e9'),
    refetchInterval: 30000,
  })

  const currentMem = useQuery({
    queryKey: ['obs-instances-current-mem'],
    queryFn: () => instantQuery('openvcp_instance_memory_usage_bytes/1048576'),
    refetchInterval: 30000,
  })

  const instances = instancesQuery.data ?? []
  const summary = counters.data

  const summaryRows = useMemo(() => {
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
    return instances.map((inst) => ({
      key: inst.name,
      name: inst.name,
      type: inst.type,
      status: inst.status,
      cpu: cpuByInst.get(inst.name) ?? null,
      memoryGiB: memByInst.get(inst.name) != null ? Number(((memByInst.get(inst.name) ?? 0) / 1024).toFixed(2)) : null,
    }))
  }, [instances, currentCpu.data, currentMem.data])

  return (
    <div>
      <PageHeader title="Observability Overview" subtitle="Real-time telemetry collected from the OpenVCP agent and stored in VictoriaMetrics." />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Instances" value={summary?.total ?? '—'} valueStyle={{ color: 'var(--ovcp-primary)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Running" value={summary?.running ?? '—'} valueStyle={{ color: 'var(--ovcp-success)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Host CPU Cores" value={summary?.cores ?? '—'} valueStyle={{ color: 'var(--ovcp-info)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Storage Used" value={formatBytes(summary?.storageBytes)} valueStyle={{ color: 'var(--ovcp-warning)' }} />
          </Card>
        </Col>
      </Row>

      <Card title="Resource usage over time" style={{ marginTop: 16 }}>
        <Space wrap size={12} style={{ marginBottom: 16 }}>
          <span style={{ color: 'var(--ovcp-text-secondary)', fontSize: 13 }}>Instance:</span>
          <Select
            style={{ width: 240 }}
            value={selected}
            onChange={setSelected}
            options={[{ value: 'all', label: 'All instances' }, ...instances.map((i) => ({ value: i.name, label: i.name }))]}
          />
          <span style={{ color: 'var(--ovcp-text-secondary)', fontSize: 13 }}>Time range:</span>
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            value={range}
            onChange={(e) => setRange(e.target.value as RangeKey)}
            options={RANGE_OPTIONS.map((o) => ({ value: o.value, label: o.value }))}
          />
        </Space>
        <UsageCharts selected={selected} range={range} />
      </Card>

      <Card title="Instance overview" style={{ marginTop: 16 }}>
        <Table
          dataSource={summaryRows}
          rowKey="key"
          pagination={false}
          locale={{
            emptyText: <EmptyState title="No instances" description="No instance telemetry has been collected yet." />,
          }}
          columns={[
            { title: 'Instance', dataIndex: 'name', key: 'name' },
            { title: 'Type', dataIndex: 'type', key: 'type', width: 120, render: (t: string) => <Tag color={t === 'vm' ? 'blue' : 'green'}>{t}</Tag> },
            { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (s: string) => <Tag color={s === 'Running' ? 'success' : 'error'}>{s}</Tag> },
            { title: 'CPU (cores)', dataIndex: 'cpu', key: 'cpu', width: 130, render: (v: number | null) => (v == null ? '—' : v.toFixed(2)) },
            { title: 'Memory (GiB)', dataIndex: 'memoryGiB', key: 'memoryGiB', width: 140, render: (v: number | null) => (v == null ? '—' : v.toFixed(2)) },
          ]}
        />
      </Card>
    </div>
  )
}