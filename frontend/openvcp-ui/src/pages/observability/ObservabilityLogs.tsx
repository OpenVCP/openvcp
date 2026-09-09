import { Card } from 'antd'
import { FileSearchOutlined } from '@ant-design/icons'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

export function ObservabilityLogs() {
  return (
    <div>
      <PageHeader title="Logs" subtitle="Centralized log collection for OpenVCP workloads." />
      <Card>
        <EmptyState
          icon={<FileSearchOutlined />}
          title="Log collection not configured"
          description="openvcp-observability currently only collects metrics (OTLP/HTTP metrics receiver). Once a logs pipeline is added to the OpenTelemetry Collector, real log entries will appear here."
        />
      </Card>
    </div>
  )
}