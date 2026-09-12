import { useState, useEffect } from 'react'
import { Card, Table, Tag, Button, Space, message } from 'antd'
import { PageHeader } from '../../components/PageHeader'
import { EmptyState } from '../../components/EmptyState'

export function ProtectionRecoveryPoints() {
  const [recoveryPoints, setRecoveryPoints] = useState<any[]>([])
  const [filterPolicy, setFilterPolicy] = useState<string>('')

  useEffect(() => {
    fetch('/api/v1/backup/recovery-points?policyId=' + filterPolicy)
      .then((res) => res.json())
      .then((data: any) => setRecoveryPoints(data?.data ?? []))
      .catch((e) => console.error('Failed to load recovery points:', e))
  }, [filterPolicy])

  const handleDelete = (id: string) => {
    fetch(`/api/v1/backup/recovery-points/${id}`, { method: 'DELETE' })
      .then(() => {
        message.success('Recovery point deleted')
        fetch('/api/v1/backup/recovery-points?policyId=' + filterPolicy).then((res) => res.json()).then((data: any) => setRecoveryPoints(data?.data ?? []))
      })
      .catch((e) => message.error(e?.message || 'Delete failed'))
  }

  return (
    <div>
      <PageHeader title="Recovery Points" subtitle="Point-in-time recovery snapshots" />
      <div style={{ marginBottom: 16 }}>
        <select
          onChange={(e) => setFilterPolicy(e.target.value)}
          style={{ marginRight: 16 }}
        >
          <option value="">Todos</option>
          <option value="all">Apenas completed</option>
        </select>
        <Button size="small" onClick={() => fetch('/api/v1/backup/recovery-points?policyId=' + filterPolicy).then((res) => res.json()).then((data: any) => setRecoveryPoints(data?.data ?? []))}>Refresh</Button>
      </div>

      {recoveryPoints.length === 0 && (
        <EmptyState
          title="Nenhum recovery point"
          description="Nenhum ponto de recuperação encontrado. Crie uma policy de backup para gerar recovery points."
        />
      )}

      <Table
        dataSource={recoveryPoints}
        rowKey="id"
        columns={[
          { title: 'Instance', dataIndex: 'instanceName', key: 'instanceName', width: 150 },
          { title: 'Project', dataIndex: 'project', key: 'project', width: 100 },
          { title: 'Size', dataIndex: 'archiveSize', key: 'archiveSize', width: 100, render: (v: number) => v ? (v / 1024 / 1024).toFixed(2) + ' GiB' : '—' },
          { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s: string) => <Tag color={s === 'completed' ? 'success' : 'error'}>{s}</Tag> },
          { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', width: 150, render: (v: string) => v ? new Date(v).toLocaleString() : '—' },
          { title: 'Actions', dataIndex: 'id', key: 'actions', width: 150, render: (_: any, record: any) => (
            <span>
              <button onClick={() => window.open(`/api/v1/backup/recovery-points/${record.id}/download`, '_blank')} style={{ marginRight: 8 }}>Download</button>
              <button onClick={() => handleDelete(record.id)} style={{ marginLeft: 8 }}>Excluir</button>
            </span>
          )},
        ]}
      />

      {recoveryPoints.length > 0 && (
        <p style={{ padding: 16, borderTop: '1px solid #eee', marginTop: 16 }}>
          Clique em "Download" para baixar o archive .tar.gz ou em "Excluir" para remover o recovery point.
        </p>
      )}
    </div>
  )
}