import { useMemo, useState } from 'react'
import { Row, Col, Card, Button, Select, Modal, Form, Radio, Popconfirm, Empty } from 'antd'
import { DeleteOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { Area, AreaChart, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer, Legend } from 'recharts'
import { StatPanel } from '../../components/StatPanel'
import { GaugePanel } from '../../components/GaugePanel'
import {
  listInstances,
  instantQuery,
  rangeQuery,
  rangeParams,
  sampleNumber,
  formatBytes,
  type RangeKey,
} from '../../services/observability'

export interface WidgetConfig {
  id: string
  type: 'line' | 'gauge' | 'stat'
  metricId: string
  instance: string
  range: RangeKey
  span: 8 | 12 | 24
}

interface MetricTemplate {
  id: string
  label: string
  unit: string
  percent: boolean
  max: number
  hostLevel: boolean
  buildInstant: (f: string) => string
  buildRange: (f: string, w: string) => string
}

function instFilter(instance: string): string {
  return instance === 'all' ? '{status="Running"}' : `{status="Running",exported_instance="${instance}"}`
}

const METRICS: MetricTemplate[] = [
  {
    id: 'cpu', label: 'CPU usage', unit: '%', percent: true, max: 100, hostLevel: false,
    buildInstant: () => '',
    buildRange: (f, w) => `sum by (exported_instance, instance) (rate(openvcp_instance_cpu_usage_nanoseconds${f}[${w}]))/1e9 / on(instance) group_left () openvcp_host_cpu_cores_total * 100`,
  },
  {
    id: 'mem', label: 'Memory usage', unit: '%', percent: true, max: 100, hostLevel: false,
    buildInstant: (f) => `openvcp_instance_memory_usage_bytes${f} / on(instance) group_left () openvcp_host_memory_bytes * 100`,
    buildRange: (f, _w) => `openvcp_instance_memory_usage_bytes${f} / on(instance) group_left () openvcp_host_memory_bytes * 100`,
  },
  {
    id: 'membytes', label: 'Memory used (bytes)', unit: 'B', percent: false, max: 0, hostLevel: false,
    buildInstant: (f) => `openvcp_instance_memory_usage_bytes${f}`,
    buildRange: (f, _w) => `openvcp_instance_memory_usage_bytes${f}`,
  },
  {
    id: 'disk', label: 'Disk used (bytes)', unit: 'B', percent: false, max: 0, hostLevel: false,
    buildInstant: (f) => `sum by (exported_instance, instance) (openvcp_instance_disk_usage_bytes${f})`,
    buildRange: (f, _w) => `sum by (exported_instance, instance) (openvcp_instance_disk_usage_bytes${f})`,
  },
  {
    id: 'netrx', label: 'Network RX (bytes/s)', unit: 'B/s', percent: false, max: 0, hostLevel: false,
    buildInstant: () => '',
    buildRange: (f, w) => `sum by (exported_instance, instance) (rate(openvcp_instance_network_rx_bytes${f}[${w}]))`,
  },
  {
    id: 'nettx', label: 'Network TX (bytes/s)', unit: 'B/s', percent: false, max: 0, hostLevel: false,
    buildInstant: () => '',
    buildRange: (f, w) => `sum by (exported_instance, instance) (rate(openvcp_instance_network_tx_bytes${f}[${w}]))`,
  },
  {
    id: 'load', label: 'Host load (1m)', unit: '%', percent: true, max: 100, hostLevel: true,
    buildInstant: () => 'sum(openvcp_host_load1) / sum(openvcp_host_cpu_cores_total) * 100',
    buildRange: (_f, _w) => 'sum(openvcp_host_load1) / sum(openvcp_host_cpu_cores_total) * 100',
  },
  {
    id: 'stor', label: 'Storage pool used', unit: '%', percent: true, max: 100, hostLevel: true,
    buildInstant: () => 'openvcp_storage_pool_used_bytes / openvcp_storage_pool_total_bytes * 100',
    buildRange: (_f, _w) => 'openvcp_storage_pool_used_bytes / openvcp_storage_pool_total_bytes * 100',
  },
]

const CHART_COLORS = ['var(--ovcp-primary)', 'var(--ovcp-warning)', 'var(--ovcp-info)', 'var(--ovcp-success)', 'var(--ovcp-error)']
const chartTooltipStyle = { background: 'var(--ovcp-card)', border: '1px solid var(--ovcp-border)', color: 'var(--ovcp-text)' }
const axisProps = { stroke: 'var(--ovcp-text-secondary)', tick: { fontSize: 11 } }

const STORAGE_KEY = 'openvcp-widgets'

function defaultWidgets(): WidgetConfig[] {
  return [
    { id: 'w-default-cpu', type: 'line', metricId: 'cpu', instance: 'all', range: '6h', span: 12 },
    { id: 'w-default-mem', type: 'gauge', metricId: 'mem', instance: 'all', range: '6h', span: 8 },
    { id: 'w-default-load', type: 'gauge', metricId: 'load', instance: 'all', range: '6h', span: 8 },
  ]
}

function readStored(): WidgetConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultWidgets()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return defaultWidgets()
    return parsed.filter((w) => w && typeof w.id === 'string')
  } catch {
    return defaultWidgets()
  }
}

function writeStored(widgets: WidgetConfig[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets))
  } catch {
    // ignore storage errors
  }
}

function newId() {
  return `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function seriesName(m: Record<string, string>) {
  const k = m.exported_instance ?? m.pool ?? m.host
  return k ?? 'value'
}

function LineWidget({ widget }: { widget: WidgetConfig }) {
  const metric = METRICS.find((m) => m.id === widget.metricId)
  const f = instFilter(widget.instance)
  const { window: win } = rangeParams(widget.range)
  const query = metric ? (metric.hostLevel ? metric.buildRange('', win) : metric.buildRange(f, win)) : ''
  const { data } = useQuery({
    queryKey: ['widget-line', widget.id, query, widget.range],
    queryFn: () => rangeQuery(query, widget.range),
    refetchInterval: 30000,
  })

  const series = useMemo(() => {
    const byTime = new Map<number, Record<string, number | string>>()
    for (const s of data ?? []) {
      const name = seriesName(s.metric)
      for (const [ts, raw] of s.values) {
        const v = Number(raw)
        if (!Number.isFinite(v)) continue
        const point = byTime.get(Number(ts)) ?? { time: Number(ts) }
        ;(point as Record<string, number | string>)[name] = v
        byTime.set(Number(ts), point)
      }
    }
    const points = Array.from(byTime.values()).sort((a, b) => Number(a.time) - Number(b.time))
    const keys = points.length > 0 ? Object.keys(points[0]).filter((k) => k !== 'time') : []
    return { points, keys }
  }, [data])

  return (
    <Card
      size="small"
      title={`${metric?.label ?? 'Metric'}${widget.instance !== 'all' ? ` — ${widget.instance}` : ''}`}
      extra={metric?.unit}
      style={{ height: '100%' }}
    >
      {series.points.length > 0 ? (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={series.points} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <defs>
              {series.keys.map((name, i) => (
                <linearGradient key={name} id={`wlg-${widget.id}-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={CHART_COLORS[i % CHART_COLORS.length]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--ovcp-border)" />
            <XAxis dataKey="time" tickFormatter={(t: number) => new Date(Number(t) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} {...axisProps} />
            <YAxis {...axisProps} />
            <ChartTooltip contentStyle={chartTooltipStyle} labelFormatter={(label) => new Date(Number(label) * 1000).toLocaleString()} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            {series.keys.map((name, i) => (
              <Area key={name} type="monotone" dataKey={name} name={name} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} fill={`url(#wlg-${widget.id}-${i})`} dot={false} connectNulls />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div style={{ height: 200 }}><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data" /></div>
      )}
    </Card>
  )
}

function GaugeWidget({ widget }: { widget: WidgetConfig }) {
  const metric = METRICS.find((m) => m.id === widget.metricId)
  const f = instFilter(widget.instance)
  const query = metric ? (metric.hostLevel ? metric.buildInstant('') : metric.buildInstant(f)) : ''
  const { data } = useQuery({
    queryKey: ['widget-gauge', widget.id, query],
    queryFn: () => instantQuery(query),
    refetchInterval: 15000,
  })
  const value = sampleNumber(data?.[0]?.value) ?? 0
  const max = metric?.percent ? 100 : metric?.max || 8
  const unit = metric?.unit ?? ''
  return (
    <Card size="small" title={`${metric?.label ?? 'Metric'}${widget.instance !== 'all' ? ` — ${widget.instance}` : ''}`} style={{ height: '100%' }}>
      <GaugePanel
        title={metric?.label ?? 'Metric'}
        value={value}
        max={max}
        unit={unit}
        subtitle={widget.instance === 'all' ? 'all instances' : widget.instance}
        color={metric?.percent && value > 85 ? undefined : 'var(--ovcp-primary)'}
        decimals={unit === '%' ? 1 : 2}
      />
    </Card>
  )
}

function StatWidget({ widget }: { widget: WidgetConfig }) {
  const metric = METRICS.find((m) => m.id === widget.metricId)
  const f = instFilter(widget.instance)
  const query = metric ? (metric.hostLevel ? metric.buildInstant('') : metric.buildInstant(f)) : ''
  const { data } = useQuery({
    queryKey: ['widget-stat', widget.id, query],
    queryFn: () => instantQuery(query),
    refetchInterval: 15000,
  })
  const value = sampleNumber(data?.[0]?.value) ?? null
  const unit = metric?.unit ?? ''
  const display = value == null ? '—' : unit === 'B' || unit === 'B/s' ? formatBytes(value) : unit === '%' ? `${value.toFixed(1)}%` : `${value} ${unit}`
  return (
    <Card size="small" title={`${metric?.label ?? 'Metric'}${widget.instance !== 'all' ? ` — ${widget.instance}` : ''}`} style={{ height: '100%' }}>
      <StatPanel title={widget.instance === 'all' ? 'All instances' : widget.instance} value={display} color="var(--ovcp-primary)" sub={metric?.label ?? ''} />
    </Card>
  )
}

export function ObservabilityWidgets({ modalOpen, setModalOpen }: { modalOpen: boolean; setModalOpen: (v: boolean) => void }) {
  const [widgets, setWidgets] = useState<WidgetConfig[]>(readStored)
  const [form] = Form.useForm()
  const instancesQuery = useQuery({ queryKey: ['widgets-instances'], queryFn: listInstances, refetchInterval: 60000 })

  const persist = (next: WidgetConfig[]) => {
    setWidgets(next)
    writeStored(next)
  }

  const onFinish = (values: any) => {
    const widget: WidgetConfig = { ...values, id: newId() }
    persist([...widgets, widget])
    setModalOpen(false)
  }

  const removeWidget = (id: string) => persist(widgets.filter((w) => w.id !== id))

  return (
    <div>
      {widgets.length > 0 && (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          {widgets.map((w) => (
            <Col key={w.id} xs={24} sm={w.span} lg={w.span}>
              <div style={{ position: 'relative' }}>
                <Popconfirm title="Remove this widget?" onConfirm={() => removeWidget(w.id)}>
                  <Button
                    size="small"
                    type="default"
                    danger
                    icon={<DeleteOutlined />}
                    style={{ position: 'absolute', top: 4, right: 4, zIndex: 5 }}
                  />
                </Popconfirm>
                {w.type === 'line' && <LineWidget widget={w} />}
                {w.type === 'gauge' && <GaugeWidget widget={w} />}
                {w.type === 'stat' && <StatWidget widget={w} />}
              </div>
            </Col>
          ))}
        </Row>
      )}

      <Modal
        title="Add Widget"
        open={modalOpen}
        onOk={() => form.submit()}
        onCancel={() => setModalOpen(false)}
        okText="Add Widget"
      >
        <Form form={form} layout="vertical" onFinish={onFinish}>
          <Form.Item name="type" label="Widget type" rules={[{ required: true }]}>
            <Radio.Group optionType="button" buttonStyle="outline">
              <Radio.Button value="line">Line chart</Radio.Button>
              <Radio.Button value="gauge">Gauge</Radio.Button>
              <Radio.Button value="stat">Stat</Radio.Button>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="metricId" label="Metric" rules={[{ required: true }]}>
            <Select options={METRICS.map((m) => ({ value: m.id, label: m.label }))} />
          </Form.Item>
          <Form.Item name="instance" label="Instance" rules={[{ required: true }]}>
            <Select
              options={[{ value: 'all', label: 'All instances' }, ...(instancesQuery.data ?? []).map((i) => ({ value: i.name, label: i.name }))]}
            />
          </Form.Item>
          <Form.Item name="range" label="Time range">
            <Select
              options={[
                { value: '1h', label: 'Last 1 hour' },
                { value: '6h', label: 'Last 6 hours' },
                { value: '24h', label: 'Last 24 hours' },
                { value: '7d', label: 'Last 7 days' },
              ]}
            />
          </Form.Item>
          <Form.Item name="span" label="Size" rules={[{ required: true }]}>
            <Radio.Group optionType="button" buttonStyle="outline">
              <Radio.Button value={8}>Narrow</Radio.Button>
              <Radio.Button value={12}>Half</Radio.Button>
              <Radio.Button value={24}>Full width</Radio.Button>
            </Radio.Group>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}