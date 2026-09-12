import { api } from './api'
import { useQuery } from '@tanstack/react-query'

export interface Repository {
  id: string
  name: string
  type: 'LOCAL' | 'NFS' | 'S3' | 'S3_COMPATIBLE' | 'CEPH'
  endpoint?: string
  path?: string
  bucket?: string
  region?: string
  accessKey?: string
  prefix?: string
  capacity?: number
  freeSpace?: number
  status: 'online' | 'offline' | 'degraded' | 'unknown'
  encryption?: boolean
  compression?: 'ZSTD' | 'LZ4' | 'NONE'
  immutable?: boolean
  createdAt: string
  updatedAt: string
}

export interface Policy {
  id: string
  name: string
  compression: 'ZSTD' | 'LZ4' | 'NONE'
  encryption: boolean
  verification: 'quick' | 'full' | 'scheduled'
  retention: RetentionPolicy
  immutable: boolean
  createdAt: string
  updatedAt: string
}

export interface RetentionPolicy {
  daily: number
  weekly: number
  monthly: number
  yearly: number
}

export interface BackupJob {
  id: string
  name: string
  description: string
  enabled: boolean
  sourceType: 'CLUSTER' | 'HOST' | 'INSTANCE' | 'INSTANCE_GROUP' | 'LABELS'
  sourceId?: string
  repositoryId: string
  policyId: string
  scheduleId?: string
  priority: number
  concurrency: number
  status: 'active' | 'disabled' | 'error'
  lastRun?: string
  nextRun?: string
  createdAt: string
  updatedAt: string
}

export interface BackupRun {
  id: string
  jobId: string
  instanceId: string
  repositoryId: string
  startedAt: string
  finishedAt?: string
  status: 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'WARNING' | 'VERIFYING'
  bytesRead?: number
  bytesWritten?: number
  duration?: number
  snapshotId?: string
  error?: string
  verificationStatus?: 'pending' | 'success' | 'failed'
}

export interface RestoreJob {
  id: string
  backupId: string
  targetHost?: string
  targetProject?: string
  targetStorage?: string
  targetInstanceName?: string
  networkMode?: string
  overwrite: boolean
  status: 'QUEUED' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELLED'
  startedAt: string
  finishedAt?: string
  error?: string
}

export interface RecoveryPoint {
  id: string
  backupId: string
  instanceId: string
  repositoryId: string
  createdAt: string
  size: number
  checksum: string
  engine: string
  engineSnapshotId: string
  status: string
}

// Repository API
export const listRepositories = () => api.get('/api/v1/backup/repositories')
export const getRepository = (id: string) => api.get(`/api/v1/backup/repositories/${id}`)
export const createRepository = (data: Partial<Repository>) => api.post('/api/v1/backup/repositories', data)
export const updateRepository = (id: string, data: Partial<Repository>) => api.put(`/api/v1/backup/repositories/${id}`, data)
export const deleteRepository = (id: string) => api.delete(`/api/v1/backup/repositories/${id}`)
export const testRepository = (id: string) => api.post(`/api/v1/backup/repositories/${id}/test`)
export const verifyRepository = (id: string) => api.post(`/api/v1/backup/repositories/${id}/verify`)
export const getRepositoryStats = (id: string) => api.get(`/api/v1/backup/repositories/${id}/stats`)

// Policy API
export const listPolicies = () => api.get('/api/v1/backup/policies')
export const getPolicy = (id: string) => api.get(`/api/v1/backup/policies/${id}`)
export const createPolicy = (data: Partial<Policy>) => api.post('/api/v1/backup/policies', data)
export const updatePolicy = (id: string, data: Partial<Policy>) => api.put(`/api/v1/backup/policies/${id}`, data)
export const deletePolicy = (id: string) => api.delete(`/api/v1/backup/policies/${id}`)

// Backup Job API
export const listBackupJobs = () => api.get('/api/v1/backup/jobs')
export const getBackupJob = (id: string) => api.get(`/api/v1/backup/jobs/${id}`)
export const createBackupJob = (data: Partial<BackupJob>) => api.post('/api/v1/backup/jobs', data)
export const updateBackupJob = (id: string, data: Partial<BackupJob>) => api.put(`/api/v1/backup/jobs/${id}`, data)
export const deleteBackupJob = (id: string) => api.delete(`/api/v1/backup/jobs/${id}`)
export const runBackupJob = (id: string) => api.post(`/api/v1/backup/jobs/${id}/run`)
export const enableBackupJob = (id: string) => api.post(`/api/v1/backup/jobs/${id}/enable`)
export const disableBackupJob = (id: string) => api.post(`/api/v1/backup/jobs/${id}/disable`)

// Backup Runs
export const listBackupRuns = (params?: { jobId?: string; status?: string; page?: number; pageSize?: number }) =>
  api.get('/api/v1/backup/runs', { params })
export const getBackupRun = (id: string) => api.get(`/api/v1/backup/runs/${id}`)
export const cancelBackupRun = (id: string) => api.post(`/api/v1/backup/runs/${id}/cancel`)

// Repositories stats
export const listRepositoryStats = () => api.get('/api/v1/backup/repositories/stats')

// Restore API
export const listRestores = () => api.get('/api/v1/backup/restores')
export const createRestore = (data: Partial<RestoreJob>) => api.post('/api/v1/backup/restores', data)
export const getRestore = (id: string) => api.get(`/api/v1/backup/restores/${id}`)
export const cancelRestore = (id: string) => api.post(`/api/v1/backup/restores/${id}/cancel`)

// Schedules
export const listSchedules = () => api.get('/api/v1/backup/schedules')
export const createSchedule = (data: any) => api.post('/api/v1/backup/schedules', data)

// Instances for backup selection
export const listInstances = () => api.get('/api/v1/backup/instances')
export const listClusters = () => api.get('/api/v1/backup/clusters')

// Health
export const healthCheck = () => api.get('/api/v1/backup/health/live')
export const readinessCheck = () => api.get('/api/v1/backup/health/ready')
export const healthFull = () => api.get('/api/v1/backup/health')

// Metrics
export const getMetrics = () => api.get('/api/v1/backup/metrics')

// React Query hooks
export const useRepositories = () => useQuery({
  queryKey: ['backup-repositories'],
  queryFn: () => listRepositories().then((r: any) => r.data?.data ?? []),
  refetchInterval: 30000,
})

export const usePolicies = () => useQuery({
  queryKey: ['backup-policies'],
  queryFn: () => listPolicies().then((r: any) => r.data?.data ?? []),
  refetchInterval: 60000,
})

export const useBackupJobs = () => useQuery({
  queryKey: ['backup-jobs'],
  queryFn: () => listBackupJobs().then((r: any) => r.data?.data ?? []),
  refetchInterval: 15000,
})

export const useBackupRuns = (params?: any) => useQuery({
  queryKey: ['backup-runs', params],
  queryFn: () => listBackupRuns(params).then((r: any) => r.data?.data ?? []),
  refetchInterval: 10000,
})

export const useRepositoryStats = () => useQuery({
  queryKey: ['backup-repository-stats'],
  queryFn: () => listRepositoryStats().then((r: any) => r.data?.data ?? []),
  refetchInterval: 60000,
})

export const useInstances = () => useQuery({
  queryKey: ['backup-instances'],
  queryFn: () => listInstances().then((r: any) => r.data?.data ?? []),
  refetchInterval: 30000,
})

export const useClusters = () => useQuery({
  queryKey: ['backup-clusters'],
  queryFn: () => listClusters().then((r: any) => r.data?.data ?? []),
  refetchInterval: 60000,
})

export const useHealth = () => useQuery({
  queryKey: ['backup-health'],
  queryFn: () => healthFull(),
  refetchInterval: 15000,
  retry: false,
})