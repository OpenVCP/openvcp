import { Card } from 'antd'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionPolicies() {
  // TODO: implement full CRUD for policies
  return (
    <div>
      <PageHeader title="Policies" subtitle="Backup policies (retention, compression, encryption, verification)" />
      <Card>
        <div style={{ textAlign: 'center', padding: 48, color: '#888' }}>
          <p>Backup Policies management - coming soon</p>
          <p style={{ color: '#aaa', fontSize: 12 }}>Retention (GFS), Compression, Encryption, Verification, Immutability</p>
        </div>
      </Card>
    </div>
  )
}