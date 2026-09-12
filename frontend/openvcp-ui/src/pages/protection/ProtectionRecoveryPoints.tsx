import { Card, Button, Space } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionRecoveryPoints() {
  // TODO: implement full recovery points management
  return (
    <div>
      <PageHeader title="Recovery Points" subtitle="Point-in-time recovery snapshots" actions={
        <Space size={8}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => {}}>Refresh</Button>
        </Space>
      } />
      <Card>
        <div style={{ textAlign: 'center', padding: 48, color: '#888' }}>
          <p>Recovery Points management - coming soon</p>
          <p style={{ color: '#aaa', fontSize: 12 }}>List all recovery points, filter by instance/job/repository, restore from point-in-time, verify integrity</p>
        </div>
      </Card>
    </div>
  )
}