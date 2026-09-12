import { useEffect, useMemo, useRef, useState } from 'react'
import { Card, Button, Select, Modal, Form, Radio, Dropdown, Empty } from 'antd'
import { MoreOutlined, EditOutlined, DeleteOutlined } from '@ant-design/icons'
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
  /** Width in percent of the dashboard row (20–100). */
  width: number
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
    buildInstant: (f) => `sum by (exported_instance, instance) (rate(openvcp_instance_cpu_usage_nanoseconds${f}[5m]))/1e9 / on(instance) group_left () openvcp_host_cpu_cores_total * 100`,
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
    buildInstant: (f) => `sum by (exported_instance, instance) (rate(openvcp_instance_network_rx_bytes${f}[5m]))`,
    buildRange: (f, w) => `sum by (exported_instance, instance) (rate(openvcp_instance_network_rx_bytes${f}[${w}]))`,
  },
  {
    id: 'nettx', label: 'Network TX (bytes/s)', unit: 'B/s', percent: false, max: 0, hostLevel: false,
    buildInstant: (f) => `sum by (exported_instance, instance) (rate(openvcp_instance_network_tx_bytes${f}[5m]))`,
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
const GAP = 12

function defaultWidgets(): WidgetConfig[] {
  return [
    { id: 'w-default-cpu', type: 'line', metricId: 'cpu', instance: 'all', range: '6h', width: 50 },
    { id: 'w-default-mem', type: 'gauge', metricId: 'mem', instance: 'all', range: '6h', width: 25 },
    { id: 'w-default-load', type: 'gauge', metricId: 'load', instance: 'all', range: '6h', width: 25 },
  ]
}

/** Migrates old {@code span}-based records to percentage widths. */
function normalizeWidget(w: any): WidgetConfig | null {
  if (!w || typeof w.id !== 'string') return null
  let width = Number(w.width)
  if (!Number.isFinite(width) || width <= 0) {
    const span = Number(w.span)
    width = span === 24 ? 100 : span === 8 ? 33 : span === 12 ? 50 : 100
  }
  return {
    id: w.id,
    type: w.type === 'gauge' || w.type === 'stat' ? w.type : 'line',
    metricId: typeof w.metricId === 'string' ? w.metricId : 'cpu',
    instance: typeof w.instance === 'string' ? w.instance : 'all',
    range: (['1h', '6h', '24h', '7d'] as const).includes(w.range) ? w.range : '6h',
    width: Math.min(100, Math.max(20, width)),
  }
}

function newId() {
  return `w-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function writeStored(widgets: WidgetConfig[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(widgets))
  } catch {
    // ignore storage errors
  }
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

function readStored(): WidgetConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultWidgets()
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return defaultWidgets()
    const widgets = parsed.map(normalizeWidget).filter((w): w is WidgetConfig => w != null)
    return widgets.length > 0 ? widgets : defaultWidgets()
  } catch {
    return defaultWidgets()
  }
}

export function ObservabilityWidgets({ modalOpen, setModalOpen }: { modalOpen: boolean; setModalOpen: (v: boolean) => void }) {
  const [widgets, setWidgets] = useState<WidgetConfig[]>(readStored)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form] = Form.useForm()
  const gridRef = useRef<HTMLDivElement>(null)
  const widgetsRef = useRef<WidgetConfig[]>(widgets)
  const dragRef = useRef<{ id: string; startX: number; startWidth: number; parentWidth: number } | null>(null)
  const instancesQuery = useQuery({ queryKey: ['widgets-instances'], queryFn: listInstances, refetchInterval: 60000 })

  useEffect(() => {
    widgetsRef.current = widgets
  }, [widgets])

  useEffect(() => {
    if (!modalOpen) return
    if (editingId) return
    form.resetFields()
    form.setFieldsValue({ type: 'line', metricId: 'cpu', instance: 'all', range: '6h', width: 50 })
  }, [modalOpen])

  const persist = (next: WidgetConfig[]) => {
    setWidgets(next)
    writeStored(next)
  }

  const openEdit = (widget: WidgetConfig) => {
    setEditingId(widget.id)
    form.setFieldsValue({
      type: widget.type,
      metricId: widget.metricId,
      instance: widget.instance,
      range: widget.range,
      width: widget.width,
    })
    setModalOpen(true)
  }

  const onFinish = (values: any) => {
    const width = Math.min(100, Math.max(20, Number(values.width) || 50))
    if (editingId) {
      const next = widgetsRef.current.map((w) => (w.id === editingId ? { ...w, ...values, width } : w))
      persist(next)
    } else {
      persist([...widgetsRef.current, { ...values, width, id: newId() }])
    }
    setEditingId(null)
    setModalOpen(false)
  }

  const removeWidget = (id: string) => persist(widgetsRef.current.filter((w) => w.id !== id))

  const startResize = (e: React.MouseEvent, w: WidgetConfig) => {
    e.preventDefault()
    e.stopPropagation()
    const parent = gridRef.current
    if (!parent) return
    dragRef.current = { id: w.id, startX: e.clientX, startWidth: w.width, parentWidth: parent.getBoundingClientRect().width }

    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current
      if (!d) return
      const next = Math.min(100, Math.max(20, Math.round(d.startWidth + ((ev.clientX - d.startX) / d.parentWidth) * 100)))
      setWidgets((prev) => prev.map((x) => (x.id === d.id ? { ...x, width: next } : x)))
    }
    const onUp = () => {
      dragRef.current = null
      writeStored(widgetsRef.current)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <div>
      {widgets.length > 0 && (
        <div ref={gridRef} style={{ display: 'flex', flexWrap: 'wrap', gap: GAP, marginBottom: 16 }}>
          {widgets.map((w) => (
            <div
              key={w.id}
              style={{ width: `calc(${w.width}% - ${GAP}px)`, minWidth: 240, boxSizing: 'border-box', position: 'relative' }}
            >
              <Dropdown
                trigger={['click']}
                menu={{
                  items: [
                    { key: 'edit', label: 'Edit widget', icon: <EditOutlined /> },
                    { type: 'divider' },
                    { key: 'remove', label: 'Remove', icon: <DeleteOutlined />, danger: true },
                  ],
                  onClick: ({ key }) => {
                    if (key === 'edit') openEdit(w)
                    else if (key === 'remove') removeWidget(w.id)
                  },
                }}
              >
                <Button
                  size="small"
                  type="text"
                  icon={<MoreOutlined />}
                  style={{ position: 'absolute', top: 2, right: 6, zIndex: 5, color: 'var(--ovcp-text-secondary)' }}
                />
              </Dropdown>
              {w.type === 'line' && <LineWidget widget={w} />}
              {w.type === 'gauge' && <GaugeWidget widget={w} />}
              {w.type === 'stat' && <StatWidget widget={w} />}
              <div
                onMouseDown={(e) => startResize(e, w)}
                title="Drag to resize"
                style={{
                  position: 'absolute',
                  top: 0,
                  right: -6,
                  width: 12,
                  height: '100%',
                  cursor: 'col-resize',
                  zIndex: 6,
                }}
              />
            </div>
          ))}
        </div>
      )}

      <Modal
        title={editingId ? 'Edit Widget' : 'Add Widget'}
        open={modalOpen}
        onOk={() => form.submit()}
        onCancel={() => { setModalOpen(false); setEditingId(null) }}
        okText={editingId ? 'Save' : 'Add Widget'}
      >
        <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ type: 'line', metricId: 'cpu', instance: 'all', range: '6h', width: 50 }}>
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
          <Form.Item name="width" label="Size (% of row)" rules={[{ required: true }]}>
            <Radio.Group optionType="button" buttonStyle="outline">
              <Radio.Button value={25}>25%</Radio.Button>
              <Radio.Button value={33}>33%</Radio.Button>
              <Radio.Button value={50}>Half</Radio.Button>
              <Radio.Button value={75}>75%</Radio.Button>
              <Radio.Button value={100}>Full width</Radio.Button>
            </Radio.Group>
          </Form.Item>
          <div style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
            Tip: drag the edge of a card to resize it, or use the “…” menu on each card to edit or remove it.
          </div>
        </Form>
      </Modal>
    </div>
  )
}