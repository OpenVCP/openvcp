import { useState, useEffect } from 'react'
import { api } from '../services/api'

export function Kubernetes() {
  const location = window.location as any
  const pathname = location.pathname
  const workloadMatch = pathname.match(/^\/kubernetes(.*)?/)

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [clustersList, setClustersList] = useState<any[]>([])

  useEffect(() => {
    if (workloadMatch) {
      // /kubernetes was clicked - fetch available clusters
      const loadClusters = async () => {
        try {
          setIsLoading(true)
          setError(null)
          const resp = await api.get(`/kubernetes/clusters`)
          setClustersList(resp.data?.data || [])
        } catch (e: any) {
          setError(e?.response?.data?.detail || e?.message || 'Failed to load clusters')
          console.error('Kubernetes clusters error:', e)
        } finally {
          setIsLoading(false)
        }
      }
      loadClusters()
    } else {
      setIsLoading(false)
    }
  }, [workloadMatch])

  if (workloadMatch && !isLoading) {
    if (error) {
      return <p>Erro: {error}</p>
    }

    if (clustersList.length === 0) {
      return <p>Nenhum cluster Kubernetes encontrado</p>
    }

    return (
      <div>
        <h3>Clusters Kubernetes</h3>
        <ul>
          {clustersList.map((c: any) => (
            <li key={c.id} style={{ marginBottom: '8px' }}>
              <a href={`/infrastructure/clusters/${c.id}/kubernetes`}>
                {c.name || c.clusterName || 'Unknown Cluster'}
              </a>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (workloadMatch && isLoading) {
    return <p>Carregando clusters Kubernetes...</p>
  }

  if (workloadMatch && error) {
    return <p>Erro: {error}</p>
  }

  return <p>Selecione um cluster para ver os detalhes do Kubernetes</p>
}