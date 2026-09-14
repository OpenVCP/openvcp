import { Card, Button, Space } from 'antd'
import { ReloadOutlined, PlusOutlined } from '@ant-design/icons'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionJobs() {
  // TODO: implement full CRUD for backup jobs
  return (
    <div>
      <PageHeader title="Backup Jobs" subtitle="Schedule and manage backup jobs" actions={
        <Space size={8}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => {}}>Refresh</Button>
          <Button type="primary" size="small" icon={<PlusOutlined />}>Add Backup Job</Button>
        </Space>
      } />
      <Card>
        <div style={{ textAlign: 'center', padding: 48, color: 'var(--ovcp-text-tertiary)' }}>
          <p>Backup Jobs management - coming soon</p>
          <p style={{ color: 'var(--ovcp-text-secondary)', fontSize: 12 }}>Source selection, scheduling, repository, policy, concurrency, manual run, enable/disable</p>
        </div>
      </Card>
    </div>
  )
}