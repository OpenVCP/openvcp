import { useMemo } from 'react'
import { Card, Table, Tag, Button, Space } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { listAlerts } from '../../services/observability'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'
import { ReloadOutlined } from '@ant-design/icons'

interface AlertRow {
  key: string
  name: string
  severity: string
  status: string
  detail: string
}

const severityColors: Record<string, string> = {
  critical: 'error',
  warning: 'warning',
  info: 'default',
}

export function ObservabilityAlerts() {
  const alertsQuery = useQuery({
    queryKey: ['obs-alerts'],
    queryFn: listAlerts,
    refetchInterval: 30000,
  })

  const rows: AlertRow[] = useMemo(() => {
    return (alertsQuery.data ?? []).map((alert, i) => {
      const a = alert as Record<string, unknown>
      const name = typeof a.name === 'string' ? a.name : 'alert'
      return {
        key: String(a.key ?? a.id ?? `${name}-${i}`),
        name,
        severity: typeof a.severity === 'string' ? a.severity : 'info',
        status: typeof a.status === 'string' ? a.status : 'firing',
        detail: typeof a.detail === 'string' ? a.detail : JSON.stringify(a),
      }
    })
  }, [alertsQuery.data])

  return (
    <div>
      <PageHeader
        title="Alerts"
        subtitle="Alerts"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => alertsQuery.refetch()}>Refresh</Button>
          </Space>
        }
      />
      <Card>
        <Table
          dataSource={rows}
          loading={alertsQuery.isLoading}
          rowKey="key"
          pagination={false}
          locale={{
            emptyText: (
              <EmptyState
                title="No active alerts"
                description="All monitored thresholds are within limits. Alerts fire when load, memory, storage, or agent health thresholds are crossed."
              />
            ),
          }}
          columns={[
            { title: 'Name', dataIndex: 'name', key: 'name', width: 200 },
            { title: 'Severity', dataIndex: 'severity', key: 'severity', width: 130, render: (s: string) => <Tag color={severityColors[s] || 'default'}>{s}</Tag> },
            { title: 'Status', dataIndex: 'status', key: 'status', width: 120, render: (s: string) => <Tag color={s === 'firing' ? 'error' : 'warning'}>{s}</Tag> },
            { title: 'Details', dataIndex: 'detail', key: 'detail' },
          ]}
        />
      </Card>
    </div>
  )
}