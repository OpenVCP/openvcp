import { useState, useEffect } from 'react'
import { Card, Button, Space } from 'antd'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionDisasterRecovery() {
  const [recoveryPoints, setRecoveryPoints] = useState<any[]>([])
  const [targetName, setTargetName] = useState('')
  const [overwrite, setOverwrite] = useState(false)

  useEffect(() => {
    fetch('/api/v1/backup/recovery-points?status=completed')
      .then((res) => res.json())
      .then((data: any) => setRecoveryPoints(data?.data ?? []))
      .catch((e) => console.error('Failed to load recovery points:', e))
  }, [])

  const handleRestore = () => {
    const payload = { recoveryPointId: recoveryPoints[0]?.id, targetName: targetName.trim(), overwrite }
    fetch('/api/v1/backup/dr/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .then((res) => res.json())
      .then(() => {
        message.success('Restore started')
        setTargetName('')
        setOverwrite(false)
        fetch('/api/v1/backup/recovery-points?status=completed').then((res) => res.json()).then((data: any) => setRecoveryPoints(data?.data ?? []))
      })
      .catch((e) => message.error(e?.message || 'Restore failed'))
  }

  return (
    <div>
      <PageHeader title="Disaster Recovery" subtitle="Restore instances, cross-host/cluster recovery" />
      <div style={{ marginBottom: 16 }}>
        <p>Selecione um recovery point para restaurar:</p>
        <select
          onChange={(e) => setTargetName(e.target.value)}
          defaultValue=""
          style={{ marginBottom: 8 }}
        >
          <option value="">Selecione um recovery point</option>
          {recoveryPoints.map((rp: any) => (
            <option key={rp.id} value={rp.id}>
              {rp.instanceName} (project: {rp.project})
            </option>
          ))}
        </select>
        <div style={{ marginBottom: 8 }}>
          <label>
            <input
              type="checkbox"
              checked={overwrite}
              onChange={(e) => setOverwrite(e.target.checked)}
            />
            <span>Overwrite existing instance</span>
          </label>
        </div>
        <Button size="primary" onClick={handleRestore}>Restaurar</Button>
      </div>

      {recoveryPoints.length === 0 && (
        <p style={{ padding: 16, textAlign: 'center' }}>
          Nenhum recovery point completed disponível. Crie uma policy de backup primeiro.
        </p>
      )}

      <p style={{ padding: 16, borderTop: '1px solid #eee', marginTop: 16 }}>
        O restore pode criar uma nova instância a partir do archive ou substituir a instância original (com overwrite). O archive será importado como imagem Incus e a nova instância será iniciada.
      </p>
    </div>
  )
}