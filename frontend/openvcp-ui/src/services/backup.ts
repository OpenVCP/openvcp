import { api } from './api'
import { useQuery } from '@tanstack/react-query'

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
  queryFn: () => fetch('/api/v1/backup/policies').then((r) => r.json()).then((d) => d?.data ?? []),
  refetchInterval: 60000,
})

export const useRecoveryPoints = (policyId?: string) => useQuery({
  queryKey: ['backup-recovery-points', policyId],
  queryFn: () => fetch(`/api/v1/backup/recovery-points?policyId=${policyId || ''}`).then((r) => r.json()).then((d) => d?.data ?? []),
  refetchInterval: 30000,
})

export const useOverview = () => useQuery({
  queryKey: ['backup-overview'],
  queryFn: () => fetch('/api/v1/backup/overview').then((r) => r.json()).then((d) => d),
  refetchInterval: 60000,
})

export const useInstances = () => useQuery({
  queryKey: ['backup-instances'],
  queryFn: () => fetch('/api/v1/backup/instances').then((r) => r.json()).then((d) => d?.data ?? []),
  refetchInterval: 30000,
})

// Actions (usar fetch direto ou hooks customizados)
export const runPolicy = (policyId: string) =>
  fetch(`/api/v1/backup/policies/${policyId}/run`, { method: 'POST' }).then((r) => r.json())

export const deleteRecoveryPoint = (id: string) =>
  fetch(`/api/v1/backup/recovery-points/${id}`, { method: 'DELETE' }).then((r) => r.json())

export const downloadRecoveryPoint = (id: string) =>
  fetch(`/api/v1/backup/recovery-points/${id}/download`).then((r) => r.blob())

export const restoreRecoveryPoint = (id: string, targetName?: string, overwrite = false) =>
  fetch('/api/v1/backup/dr/restore', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recoveryPointId: id, targetName, overwrite }),
  }).then((r) => r.json())

export const drOverview = () => fetch('/api/v1/backup/dr/overview').then((r) => r.json())

export const listRepositories = () => fetch('/api/v1/backup/repositories').then((r) => r.json())

export const listInstancesApi = () => fetch('/api/v1/backup/instances').then((r) => r.json())