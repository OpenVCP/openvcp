import { Card } from 'antd'
import { AppstoreOutlined } from '@ant-design/icons'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

export function ObservabilityEvents() {
  return (
    <div>
      <PageHeader title="Events" subtitle="Operational events emitted by the observability stack." />
      <Card>
        <EmptyState
          icon={<AppstoreOutlined />}
          title="No event source configured"
          description="openvcp-observability does not emit or forward operational events yet. When the OpenTelemetry Collector is configured with an events/logs pipeline, real events will appear here."
        />
      </Card>
    </div>
  )
}