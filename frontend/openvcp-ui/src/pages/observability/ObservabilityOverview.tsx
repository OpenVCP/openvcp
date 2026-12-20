import { useMemo, useState } from 'react'
import { Row, Col, Card, Select, Radio, Table, Tag, Space, Button } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Legend } from 'recharts'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { StatPanel } from '../../components/StatPanel'
import { GaugePanel } from '../../components/GaugePanel'
import { ObservabilityWidgets } from './ObservabilityWidgets'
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

function buildChartData(samples: SeriesSample[], keyFn: (m: Record<string, string>) => string): ChartPoint[] {
  const byTime = new Map<number, ChartPoint>()
  for (const series of samples) {
    const name = keyFn(series.metric)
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

const chartTooltipStyle = { background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }
const axisProps = { stroke: 'var(--ovcp-text-secondary)', tick: { fontSize: 11 } }

/** Host telemetry gauges (CPU % / Memory % / Load / Storage %) — Grafana-style. */
function HostGauges() {
  
  const hostMemUsed = useQuery({ queryKey: ['obs-gauge-mem-used'], queryFn: () => instantQuery('openvcp_host_memory_used_bytes'), refetchInterval: 15000 })
  const hostMemTotal = useQuery({ queryKey: ['obs-gauge-mem-total'], queryFn: () => instantQuery('openvcp_host_memory_bytes'), refetchInterval: 15000 })
  const hostLoad = useQuery({ queryKey: ['obs-gauge-load'], queryFn: () => rangeQuery('sum(openvcp_host_load1) / sum(openvcp_host_cpu_cores_total) * 100', '1h'), refetchInterval: 30000, select: (data) => { const v = data?.[0]?.values?.[0]?.[1]; return v != null ? Number(v) : 0 } })
  const storageUsed = useQuery({ queryKey: ['obs-gauge-storage-used'], queryFn: () => instantQuery('sum(openvcp_storage_pool_used_bytes)'), refetchInterval: 15000 })
  const storageTotal = useQuery({ queryKey: ['obs-gauge-storage-total'], queryFn: () => instantQuery('sum(openvcp_storage_pool_total_bytes)'), refetchInterval: 15000 })

  const cpuUsagePct = useQuery({ 
    queryKey: ['obs-gauge-cpu-usage-pct'], 
    queryFn: () => rangeQuery('sum(rate(openvcp_instance_cpu_usage_nanoseconds[5m]))/1e9 / sum(openvcp_host_cpu_cores_total) * 100', '1h'),
    refetchInterval: 30000,
    select: (data) => {
      const val = data?.[0]?.values?.[0]?.[1]
      return val != null ? Number(val) : 0
    }
  })

  const memPct = useMemo(() => {
    const used = sampleNumber(hostMemUsed.data?.[0]?.value) ?? 0
    const total = sampleNumber(hostMemTotal.data?.[0]?.value) ?? 0
    if (total > 0) return (used / total) * 100
    return 0
  }, [hostMemUsed.data, hostMemTotal.data])

  const storePct = useMemo(() => {
    const used = sampleNumber(storageUsed.data?.[0]?.value) ?? 0
    const total = sampleNumber(storageTotal.data?.[0]?.value) ?? 0
    if (total > 0) return (used / total) * 100
    return 0
  }, [storageUsed.data, storageTotal.data])

  const cpuPct = cpuUsagePct.data ?? 0

  return (
    <Row gutter={[16, 16]}>
      <Col xs={12} md={6}>
        <GaugePanel title="CPU usage" value={cpuPct} max={100} unit="%" color={cpuPct > 85 ? undefined : 'var(--ovcp-success)'} subtitle="of host cores" />
      </Col>
      <Col xs={12} md={6}>
        <GaugePanel title="Memory" value={memPct} max={100} unit="%" color={memPct > 85 ? undefined : 'var(--ovcp-success)'} subtitle="of host memory" />
      </Col>
      <Col xs={12} md={6}>
        <GaugePanel title="Load (1m)" value={hostLoad.data ?? 0} max={100} unit="%" color="var(--ovcp-warning)" decimals={1} subtitle="of host cores" />
      </Col>
      <Col xs={12} md={6}>
        <GaugePanel title="Storage" value={storePct} max={100} unit="%" color={storePct > 85 ? undefined : 'var(--ovcp-primary)'} subtitle="of total storage" />
      </Col>
    </Row>
  )
}

/** Clean tabular panel for live instance CPU / memory — Grafana stat-table style (percentages). */
function InstanceTables() {
  const instancesQuery = useQuery({ queryKey: ['obs-instances'], queryFn: listInstances, refetchInterval: 30000 })

  const currentCpu = useQuery({
    queryKey: ['obs-instances-current-cpu'],
    queryFn: () => instantQuery('sum by (exported_instance, instance) (rate(openvcp_instance_cpu_usage_nanoseconds{status="Running"}[5m]))/1e9 / on(instance) group_left () openvcp_host_cpu_cores_total * 100'),
    refetchInterval: 15000,
  })

  const currentMem = useQuery({
    queryKey: ['obs-instances-current-mem'],
    queryFn: () => instantQuery('openvcp_instance_memory_usage_bytes{status="Running"} / on(instance) group_left () openvcp_host_memory_bytes * 100'),
    refetchInterval: 15000,
  })

  const instances = instancesQuery.data ?? []

  const rows = useMemo(() => {
    const cpuBy = new Map<string, number>()
    const memBy = new Map<string, number>()
    for (const s of currentCpu.data ?? []) {
      const v = sampleNumber(s.value)
      const k = s.metric.exported_instance ?? s.metric.instance ?? ''
      if (v != null) cpuBy.set(k, v)
    }
    for (const s of currentMem.data ?? []) {
      const v = sampleNumber(s.value)
      const k = s.metric.exported_instance ?? s.metric.instance ?? ''
      if (v != null) memBy.set(k, v)
    }
    return instances.map((inst) => ({
      key: inst.name,
      name: inst.name,
      type: inst.type,
      status: inst.status,
      cpuPct: cpuBy.get(inst.name) ?? null,
      memPct: memBy.get(inst.name) ?? null,
    }))
  }, [instances, currentCpu.data, currentMem.data])

  return (
    <Card title="Instance telemetry (%)" style={{ height: '100%' }}>
      <Table
        dataSource={rows}
        rowKey="key"
        pagination={false}
        size="small"
        locale={{
          emptyText: <EmptyState title="No instances" description="No instance telemetry has been collected yet." />,
        }}
        columns={[
          { title: 'Instance', dataIndex: 'name', key: 'name' },
          { title: 'Type', dataIndex: 'type', key: 'type', width: 110, render: (t: string) => <Tag color={t === 'virtual-machine' ? 'blue' : 'green'}>{t === 'virtual-machine' ? 'VM' : 'Container'}</Tag> },
          { title: 'Status', dataIndex: 'status', key: 'status', width: 110, render: (s: string) => <Tag color={s === 'Running' ? 'success' : 'error'}>{s}</Tag> },
          { title: 'CPU (%)', dataIndex: 'cpuPct', key: 'cpuPct', width: 130, render: (v: number | null) => (v == null ? '—' : `${v.toFixed(1)}%`) },
          { title: 'Memory (%)', dataIndex: 'memPct', key: 'memPct', width: 140, render: (v: number | null) => (v == null ? '—' : `${v.toFixed(1)}%`) },
        ]}
      />
    </Card>
  )
}

/** Per-instance CPU / memory trend with Grafana-style area fills — percentages. */
function UsageTrends({ selected, range }: { selected: string; range: RangeKey }) {
  const filter = selected === 'all' ? '{status="Running"}' : `{status="Running",exported_instance="${selected}"}`
  const window = rangeParams(range).window

  // CPU: percentage of host cores per instance
  const cpuQuery = `sum by (exported_instance, instance) (rate(openvcp_instance_cpu_usage_nanoseconds${filter}[${window}]))/1e9 / on(instance) group_left () openvcp_host_cpu_cores_total * 100`
  // Memory: percentage of host memory per instance
  const memQuery = `openvcp_instance_memory_usage_bytes${filter} / on(instance) group_left () openvcp_host_memory_bytes * 100`

  const cpuResult = useQuery({ queryKey: ['obs-trend-cpu', cpuQuery, range], queryFn: () => rangeQuery(cpuQuery, range), refetchInterval: 30000 })
  const memResult = useQuery({ queryKey: ['obs-trend-mem', memQuery, range], queryFn: () => rangeQuery(memQuery, range), refetchInterval: 30000 })

  const keyFn = (m: Record<string, string>) => m.exported_instance ?? m.instance ?? 'unknown'
  const cpuData = useMemo(() => buildChartData(cpuResult.data ?? [], keyFn), [cpuResult.data])
  const memData = useMemo(() => buildChartData(memResult.data ?? [], keyFn), [memResult.data])

  const cpuSeries = useMemo(() => cpuData.length > 0 ? Object.keys(cpuData[0]).filter((k) => k !== 'time') : [], [cpuData])
  const memSeries = useMemo(() => memData.length > 0 ? Object.keys(memData[0]).filter((k) => k !== 'time') : [], [memData])

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24}>
        <Card title="CPU usage (%)" size="small">
          {cpuData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={cpuData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  {cpuSeries.map((name, i) => (
                    <linearGradient key={name} id={`cpu-grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
                <XAxis dataKey="time" tickFormatter={axisTick} {...axisProps} />
                <YAxis {...axisProps} domain={[0, 100]} />
                <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {cpuSeries.map((name, i) => (
                  <Area key={name} type="monotone" dataKey={name} name={name} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} fill={`url(#cpu-grad-${i})`} dot={false} connectNulls />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No CPU metrics yet" description="CPU usage will appear as the agent reports data." />
          )}
        </Card>
      </Col>
      <Col xs={24}>
        <Card title="Memory usage (%)" size="small">
          {memData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={memData} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  {memSeries.map((name, i) => (
                    <linearGradient key={name} id={`mem-grad-${i}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
                <XAxis dataKey="time" tickFormatter={axisTick} {...axisProps} />
                <YAxis {...axisProps} domain={[0, 100]} />
                <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                {memSeries.map((name, i) => (
                  <Area key={name} type="monotone" dataKey={name} name={name} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} fill={`url(#mem-grad-${i})`} dot={false} connectNulls />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="No memory metrics yet" description="Memory usage will appear as the agent reports data." />
          )}
        </Card>
      </Col>
    </Row>
  )
}

export function ObservabilityOverview() {
  const [selected, setSelected] = useState('all')
  const [range, setRange] = useState<RangeKey>('6h')
  const [widgetOpen, setWidgetOpen] = useState(false)

  const instancesQuery = useQuery({
    queryKey: ['obs-instances-list'],
    queryFn: listInstances,
    refetchInterval: 30000,
  })

  const counters = useQuery({
    queryKey: ['obs-summary'],
    queryFn: async () => {
      const [totalRaw, runningRaw, coresRaw, storageRaw, imagesRaw, memUsedRaw, memTotalRaw] = await Promise.all([
        instantQuery('count(openvcp_instance_info)'),
        instantQuery('count(openvcp_instance_info{status="Running"})'),
        instantQuery('openvcp_host_cpu_cores_total'),
        instantQuery('sum(openvcp_storage_pool_used_bytes)'),
        instantQuery('count(openvcp_image_size_bytes)'),
        instantQuery('openvcp_host_memory_used_bytes'),
        instantQuery('openvcp_host_memory_bytes'),
      ])
      const used = sampleNumber(memUsedRaw?.[0]?.value) ?? 0
      const totalMem = sampleNumber(memTotalRaw?.[0]?.value) ?? 0
      return {
        total: sampleNumber(totalRaw?.[0]?.value) ?? 0,
        running: sampleNumber(runningRaw?.[0]?.value) ?? 0,
        cores: sampleNumber(coresRaw?.[0]?.value) ?? 0,
        storageBytes: sampleNumber(storageRaw?.[0]?.value) ?? 0,
        images: sampleNumber(imagesRaw?.[0]?.value) ?? 0,
        memPct: totalMem > 0 ? (used / totalMem) * 100 : 0,
        memUsedGiB: used / 1024 / 1024 / 1024,
        memTotalGiB: totalMem / 1024 / 1024 / 1024,
      }
    },
    refetchInterval: 30000,
  })

  const instances = instancesQuery.data ?? []
  const summary = counters.data

  return (
    <div>
      <PageHeader
        title="Observability Overview"
        subtitle="Observability Overview"
        actions={
          <Button size="small" type="default" icon={<PlusOutlined />} onClick={() => setWidgetOpen(true)}>
            Add Widget
          </Button>
        }
      />

      <ObservabilityWidgets modalOpen={widgetOpen} setModalOpen={setWidgetOpen} />

      {/* Top stat row */}
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <StatPanel title="Instances" value={summary?.total ?? '—'} color="var(--ovcp-primary)" sub="total discovered" />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Running" value={summary?.running ?? '—'} color="var(--ovcp-success)" sub="healthy instances" />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Host CPU Cores" value={summary?.cores ?? '—'} color="var(--ovcp-info)" sub="total vCPU" />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Memory" value={summary?.memPct != null ? `${summary.memPct.toFixed(0)}%` : '—'} color={summary?.memPct != null && summary.memPct > 85 ? 'var(--ovcp-error)' : 'var(--ovcp-success)'} sub={summary ? `${summary.memUsedGiB.toFixed(1)} / ${summary.memTotalGiB.toFixed(1)} GiB` : ''} />
        </Col>
      </Row>

      {/* Gauge row */}
      <HostGauges />

      {/* Stat row: storage + images */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={12} md={6}>
          <StatPanel title="Storage Used" value={formatBytes(summary?.storageBytes)} color="var(--ovcp-warning)" sub="across pools" />
        </Col>
        <Col xs={12} md={6}>
          <StatPanel title="Images" value={summary?.images ?? '—'} color="var(--ovcp-info)" sub="cached locally" />
        </Col>
        <Col xs={12} md={12}>
          <Card title="Filters" size="small" style={{ height: '100%' }}>
            <Space wrap size={12}>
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
                value={range}
                onChange={(e) => setRange(e.target.value as RangeKey)}
                options={RANGE_OPTIONS.map((o) => ({ value: o.value, label: o.value }))}
              />
            </Space>
          </Card>
        </Col>
      </Row>

      {/* Trends + instance table */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={14}>
          <UsageTrends selected={selected} range={range} />
        </Col>
        <Col xs={24} lg={10}>
          <Row gutter={[16, 16]}>
            <Col xs={24}>
              <InstanceTables />
            </Col>
          </Row>
        </Col>
      </Row>
    </div>
  )
}