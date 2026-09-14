import { Card, Button, Space } from 'antd'
import { ReloadOutlined, FileTextOutlined } from '@ant-design/icons'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionRuns() {
  // TODO: implement full backup runs history
  return (
    <div>
      <PageHeader title="Backup Runs" subtitle="History of all backup executions" actions={
        <Space size={8}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => {}}>Refresh</Button>
          <Button size="small" icon={<FileTextOutlined />} onClick={() => {}}>Export CSV</Button>
        </Space>
      } />
      <Card>
        <div style={{ textAlign: 'center', padding: 48, color: 'var(--ovcp-text-tertiary)' }}>
          <p>Backup Runs history - coming soon</p>
          <p style={{ color: 'var(--ovcp-text-secondary)', fontSize: 12 }}>Full history with filtering (job, instance, repository, status, date range), drill-down details, logs, cancel/retry actions</p>
        </div>
      </Card>
    </div>
  )
}