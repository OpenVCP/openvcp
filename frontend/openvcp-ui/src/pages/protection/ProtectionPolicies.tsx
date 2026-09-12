import { useState, useEffect } from 'react'
import { Card, Button, Space, message } from 'antd'
import { PageHeader } from '../../components/PageHeader'

export function ProtectionPolicies() {
  const [policies, setPolicies] = useState<any[]>([])
  const [isAdding, setIsAdding] = useState(false)
  const [editingPolicy, setEditingPolicy] = useState<any>(null)

  useEffect(() => {
    fetch('/api/v1/backup/policies')
      .then((res) => res.json())
      .then((data: any) => setPolicies(data?.data ?? []))
      .catch((e) => console.error('Failed to load policies:', e))
  }, [])

  const handleSave = (values: any) => {
    const method = editingPolicy ? 'PUT' : 'POST'
    const url = editingPolicy ? `/api/v1/backup/policies/${editingPolicy.id}` : '/api/v1/backup/policies'
    fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(values),
    })
      .then((res) => res.json())
      .then(() => {
        message.success(editingPolicy ? 'Policy updated' : 'Policy created')
        setIsAdding(false)
        setEditingPolicy(null)
        fetch('/api/v1/backup/policies').then((res) => res.json()).then((data: any) => setPolicies(data?.data ?? []))
      })
      .catch((e) => message.error(e?.message || 'Save failed'))
  }

  return (
    <div>
      <PageHeader title="Policies" subtitle="Backup policies (retention, compression, encryption, verification)" />
      <Card>
        <div style={{ marginBottom: 16 }}>
          <Button type="primary" onClick={() => setIsAdding(true)}>+ Adicionar Policy</Button>
          {isAdding && (
            <div style={{ marginBottom: 16, padding: 16, border: '1px dashed var(--ovcp-border)', borderRadius: 4 }}>
              <h4>Nova Policy</h4>
              <form onSubmit={(e) => { e.preventDefault(); handleSave({
                name: (e.target as any).name.value,
                targetType: (e.target as any).targetType.value,
                target: (e.target as any).target.value,
                project: (e.target as any).project.value,
                intervalMinutes: parseInt((e.target as any).intervalMinutes.value) || 1440,
                retentionCount: parseInt((e.target as any).retentionCount.value) || 7,
                enabled: (e.target as any).enabled === true,
              })} >
                <div style={{ marginBottom: 12 }}>
                  <label>Nome</label>
                  <input name="name" defaultValue="" />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Target Type</label>
                  <select defaultValue="instance" name="targetType">
                    <option value="instance">Instância específica</option>
                    <option value="all">Todas as instâncias</option>
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Target (nome da instância)</label>
                  <input name="target" defaultValue="" />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Project</label>
                  <select name="project" defaultValue="default">
                    <option value="default">default</option>
                    <option value="vdc-dc-vg005">vdc-dc-vg005</option>
                    <option value="vdc-dc-vg007">vdc-dc-vg007</option>
                    <option value="vdc-dc-vg009">vdc-dc-vg009</option>
                  </select>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Interval (minutos)</label>
                  <input name="intervalMinutes" defaultValue="1440" type="number" min="1" />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Retenção</label>
                  <input name="retentionCount" defaultValue="7" type="number" min="1" />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label>Enabled</label>
                  <input type="checkbox" name="enabled" defaultChecked />
                </div>
                <button type="submit">Salvar</button>
              </form>
            </div>
          )}
          {policies.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ padding: 8, textAlign: 'left' }}>Name</th>
                    <th style={{ padding: 8, textAlign: 'left' }}>Target Type</th>
                    <th style={{ padding: 8, textAlign: 'left' }}>Target</th>
                    <th style={{ padding: 8, textAlign: 'left' }}>Project</th>
                    <th style={{ padding: 8, textAlign: 'left' }}>Enabled</th>
                    <th style={{ padding: 8, textAlign: 'left' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.map((p: any) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: 8 }}>{p.name}</td>
                      <td style={{ padding: 8 }}>{p.targetType}</td>
                      <td style={{ padding: 8 }}>{p.target || '—'}</td>
                      <td style={{ padding: 8 }}>{p.project}</td>
                      <td style={{ padding: 8 }}>{p.enabled ? 'Sim' : 'Não'}</td>
                      <td style={{ padding: 8 }}>
                        <button onClick={() => setEditingPolicy(p)} style={{ marginRight: 8 }}>Editar</button>
                        <button onClick={() => { /* delete */ }} style={{ marginLeft: 8 }}>Excluir</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>

      {isAdding && (
        <div style={{ marginTop: 16, padding: 16, border: '1px solid var(--ovcp-border)', borderRadius: 4 }}>
          <h4>Nova Policy (em edição)</h4>
          <p>Preencha o formulário acima e clique em "Salvar".</p>
        </div>
      )}
    </div>
  )
}