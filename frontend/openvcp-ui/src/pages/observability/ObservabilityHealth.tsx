import { useMemo } from 'react'
import { Row, Col, Card, Statistic, Table, Tag } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../services/api'
import { instantQuery, sampleNumber } from '../../services/observability'
import { PageHeader } from '../../components/PageHeader'

interface HealthRow {
  key: string
  component: string
  status: 'healthy' | 'unhealthy' | 'unknown'
  detail: string
}

export function ObservabilityHealth() {
  const liveness = useQuery({
    queryKey: ['obs-health-live'],
    queryFn: async () => (await api.get('/observability/health/live')).data,
    refetchInterval: 15000,
    retry: false,
  })

  const readiness = useQuery({
    queryKey: ['obs-health-ready'],
    queryFn: async () => (await api.get('/observability/health/ready')).data,
    refetchInterval: 15000,
    retry: false,
  })

  const health = useQuery({
    queryKey: ['obs-health'],
    queryFn: async () => (await api.get('/observability/health')).data,
    refetchInterval: 15000,
    retry: false,
  })

  const freshness = useQuery({
    queryKey: ['obs-freshness'],
    queryFn: async () => {
      const samples = await instantQuery('timestamp(openvcp_instance_info)')
      return sampleNumber(samples[0]?.value)
    },
    refetchInterval: 15000,
    retry: false,
  })

  const rows: HealthRow[] = useMemo(() => {
    const apiOk = !!health.data && health.data?.status === 'ok'
    const vmOk = readiness.data?.status === 'ready'
    const lastSample = freshness.data != null ? Number(freshness.data) : null
    const ageSec = lastSample != null ? Math.floor((Date.now() / 1000) - lastSample) : null
    return [
      {
        key: 'api',
        component: 'Observability API',
        status: apiOk ? 'healthy' : 'unhealthy',
        detail: apiOk
          ? `version ${health.data?.version ?? 'unknown'} — ${health.data?.timestamp ?? ''}`
          : 'API not responding',
      },
      {
        key: 'vm',
        component: 'VictoriaMetrics',
        status: vmOk ? 'healthy' : 'unhealthy',
        detail: vmOk ? 'health/ready reported ready' : 'VictoriaMetrics unreachable',
      },
      {
        key: 'pipeline',
        component: 'Data pipeline freshness',
        status: ageSec != null && ageSec < 120 ? 'healthy' : ageSec != null ? 'unknown' : 'unknown',
        detail:
          ageSec != null
            ? `Last sample collected ${ageSec} seconds ago`
            : 'No samples found yet — the agent may not have reported data',
      },
    ]
  }, [health.data, readiness.data, liveness.data, freshness.data])

  const healthyCount = rows.filter((r) => r.status === 'healthy').length

  return (
    <div>
      <PageHeader title="Health" subtitle="Live health status of the observable stack components." />
      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="API" value={health.data?.status === 'ok' ? 'Operational' : 'Unavailable'} valueStyle={{ color: health.data?.status === 'ok' ? 'var(--ovcp-success)' : 'var(--ovcp-error)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="VictoriaMetrics" value={readiness.data?.status === 'ready' ? 'Operational' : 'Unavailable'} valueStyle={{ color: readiness.data?.status === 'ready' ? 'var(--ovcp-success)' : 'var(--ovcp-error)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Healthy Components" value={`${healthyCount}/${rows.length}`} valueStyle={{ color: 'var(--ovcp-info)' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="API Version" value={health.data?.version ?? '—'} valueStyle={{ color: 'var(--ovcp-primary)' }} />
          </Card>
        </Col>
      </Row>
      <Card title="Component Health" style={{ marginTop: 16 }}>
        <Table
          dataSource={rows}
          rowKey="key"
          pagination={false}
          columns={[
            { title: 'Component', dataIndex: 'component', key: 'component', width: 240 },
            {
              title: 'Status',
              dataIndex: 'status',
              key: 'status',
              width: 140,
              render: (status: string) => <Tag color={status === 'healthy' ? 'success' : status === 'unhealthy' ? 'error' : 'default'}>{status}</Tag>,
            },
            { title: 'Detail', dataIndex: 'detail', key: 'detail' },
          ]}
        />
      </Card>
    </div>
  )
}