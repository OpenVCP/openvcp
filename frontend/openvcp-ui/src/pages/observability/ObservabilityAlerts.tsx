import { useMemo } from 'react'
import { Card, Table, Button, Space, message } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { api } from '../../services/api'
import { listAlerts } from '../../services/observability'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

interface AlertRow {
  key: string
  name: string
  detail: string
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
      const detail = JSON.stringify(a)
      return { key: String(a.id ?? `${name}-${i}`), name, detail }
    })
  }, [alertsQuery.data])

  const handleDelete = async (key: string) => {
    try {
      await api.delete(`/observability/alerts/${key}`)
      message.success('Alert deleted')
      alertsQuery.refetch()
    } catch (err) {
      const aerr = err as { response?: { data?: { error?: string } } }
      message.error(aerr.response?.data?.error ?? 'The alerting API is not implemented yet.')
    }
  }

  return (
    <div>
      <PageHeader title="Alerts" subtitle="Alerting rules and fired alerts from the observability stack." />
      <Card>
        <Table
          dataSource={rows}
          loading={alertsQuery.isLoading}
          rowKey="key"
          pagination={false}
          locale={{
            emptyText: (
              <EmptyState
                title="No alerts"
                description="No alerting rules have been defined or fired. Alerts returned by openvcp-observability will appear here."
              />
            ),
          }}
          columns={[
            { title: 'Name', dataIndex: 'name', key: 'name' },
            { title: 'Details', dataIndex: 'detail', key: 'detail' },
            {
              title: 'Actions',
              key: 'actions',
              width: 160,
              render: (_: unknown, record: AlertRow) => (
                <Space>
                  <Button size="small" type="link" disabled title="Editing alerts is not supported by the API yet">
                    Edit
                  </Button>
                  <Button size="small" type="default" danger onClick={() => handleDelete(record.key)}>
                    Delete
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </Card>
    </div>
  )
}