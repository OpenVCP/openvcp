import { api } from './api'
import { useQuery } from '@tanstack/react-query'

export function formatBytes(bytes?: number | null): string {
  if (bytes == null || isNaN(bytes) || bytes < 0) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v >= 1000 && i > 0 ? 0 : 1)} ${units[i]}`
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '—'
  }
}

export interface Policy {
  id: string
  name: string
  targetType: 'instance' | 'all'
  target?: string
  project: string
  intervalMinutes: number
  cron?: string
  retentionCount: number
  enabled: boolean
  status: 'idle' | 'running' | 'error'
  lastStatus?: string
  lastError?: string
  lastRunAt?: string
  createdAt: string
  updatedAt: string
}

export interface RecoveryPoint {
  id: string
  policyId: string
  instanceName: string
  project: string
  archivePath: string
  archiveSize: number
  status: 'completed' | 'failed'
  createdAt: string
  completedAt?: string
  snapshotName?: string
}

export interface DrOverview {
  recoveryPoints: number
  totalBytes: number
  protectedInstances: number
  policiesActive: number
  lastRecoveryPoint?: string
}

// Repository (local store info)
export interface RepositoryInfo {
  path: string
  type: 'local'
  status: 'online' | 'offline'
  capacity: number
  freeSpace: number
  archives: number
  backupBytes: number
}

// Instance for backup selection
export interface BackupInstance {
  id: string
  name: string
  project: string
  type: 'container' | 'virtual-machine'
  status: string
}

// React Query hooks para o engine openvcp-backup

export const usePolicies = () => useQuery({
  queryKey: ['backup-policies'],
  queryFn: () => api.get('/backup/policies').then((r) => r.data?.data ?? []),
  refetchInterval: 60000,
})

export const useRecoveryPoints = (policyId?: string) => useQuery({
  queryKey: ['backup-recovery-points', policyId],
  queryFn: () => api.get('/backup/recovery-points', { params: { policyId: policyId || '' } }).then((r) => r.data?.data ?? []),
  refetchInterval: 30000,
})

export const useOverview = () => useQuery({
  queryKey: ['backup-overview'],
  queryFn: () => api.get('/backup/overview').then((r) => r.data),
  refetchInterval: 60000,
})

export const useInstances = () => useQuery({
  queryKey: ['backup-instances'],
  queryFn: () => api.get('/backup/instances').then((r) => r.data?.data ?? []),
  refetchInterval: 30000,
})

// Actions (usar api client autenticado)
export const runPolicy = (policyId: string) =>
  api.post(`/backup/policies/${policyId}/run`).then((r) => r.data)

export const deleteRecoveryPoint = (id: string) =>
  api.delete(`/backup/recovery-points/${id}`).then((r) => r.data)

export const downloadRecoveryPoint = (id: string) =>
  api.get(`/backup/recovery-points/${id}/download`, { responseType: 'blob' }).then((r) => r.data)

export const restoreRecoveryPoint = (id: string, targetName?: string, overwrite = false) =>
  api.post('/backup/dr/restore', { recoveryPointId: id, targetName, overwrite }).then((r) => r.data)

export const drOverview = () => api.get('/backup/dr/overview').then((r) => r.data)

export const listRepositories = () => api.get('/backup/repositories').then((r) => r.data)

export const listInstancesApi = () => api.get('/backup/instances').then((r) => r.data)