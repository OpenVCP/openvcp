import { Card, Button, Space } from 'antd'
import { ReloadOutlined, UploadOutlined } from '@ant-design/icons'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionDisasterRecovery() {
  // TODO: implement full disaster recovery management
  return (
    <div>
      <PageHeader title="Disaster Recovery" subtitle="Restore instances, cross-host/cluster recovery, bare-metal recovery" actions={
        <Space size={8}>
          <Button size="small" icon={<ReloadOutlined />} onClick={() => {}}>Refresh</Button>
          <Button type="primary" size="small" icon={<UploadOutlined />}>New Restore</Button>
        </Space>
      } />
      <Card>
        <div style={{ textAlign: 'center', padding: 48, color: '#888' }}>
          <p>Disaster Recovery orchestration - coming soon</p>
          <p style={{ color: '#aaa', fontSize: 12 }}>
            Restore original / new instance / other host / other cluster, network mapping, storage mapping, overwrite protection, point-in-time recovery
          </p>
        </div>
      </Card>
    </div>
  )
}