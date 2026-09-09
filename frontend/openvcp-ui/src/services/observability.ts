import { api } from './api'

export interface InstanceInfo {
  name: string
  type: string
  status: string
}

export interface RepositoryInfo {
  name: string
  driver: string
  used_bytes: number
}

export interface SeriesMetric {
  [label: string]: string
}

export interface SeriesSample {
  metric: SeriesMetric
  values: Array<[number | string, string]>
}

export interface InstantSample {
  metric: SeriesMetric
  value: [number | string, string] | null
}

export type RangeKey = '1h' | '6h' | '24h' | '7d'

export const RANGE_OPTIONS: Array<{ value: RangeKey; label: string }> = [
  { value: '1h', label: 'Last 1 hour' },
  { value: '6h', label: 'Last 6 hours' },
  { value: '24h', label: 'Last 24 hours' },
  { value: '7d', label: 'Last 7 days' },
]

const RANGE_CONFIG: Record<RangeKey, { seconds: number; step: string; window: string }> = {
  '1h': { seconds: 3600, step: '1m', window: '5m' },
  '6h': { seconds: 6 * 3600, step: '5m', window: '10m' },
  '24h': { seconds: 24 * 3600, step: '15m', window: '30m' },
  '7d': { seconds: 7 * 24 * 3600, step: '1h', window: '2h' },
}

export function rangeParams(range: RangeKey): { start: number; end: number; step: string; window: string } {
  const cfg = RANGE_CONFIG[range]
  const end = Math.floor(Date.now() / 1000)
  return { start: end - cfg.seconds, end, step: cfg.step, window: cfg.window }
}

export async function listInstances(): Promise<InstanceInfo[]> {
  const response = await api.get('/observability/instances')
  return (response.data?.data ?? []) as InstanceInfo[]
}

export async function listRepositories(): Promise<RepositoryInfo[]> {
  const response = await api.get('/observability/repositories')
  return (response.data?.data ?? []) as RepositoryInfo[]
}

export async function listAlerts(): Promise<unknown[]> {
  const response = await api.get('/observability/alerts')
  return (response.data?.data ?? []) as unknown[]
}

export async function instantQuery(query: string): Promise<InstantSample[]> {
  const response = await api.get('/observability/metrics', { params: { query } })
  return (response.data?.data?.result ?? []) as InstantSample[]
}

export async function rangeQuery(query: string, range: RangeKey): Promise<SeriesSample[]> {
  const { start, end, step } = rangeParams(range)
  const response = await api.post('/observability/metrics/query', { query, start, end, step })
  return (response.data?.data?.result ?? []) as SeriesSample[]
}

export function sampleNumber(value: Array<[number | string, string]> | [number | string, string] | null | undefined, index = 1): number | null {
  if (!value) return null
  const pair = Array.isArray(value[0]) ? (value as Array<[number | string, string]>)[index] : (value as [number | string, string])[index]
  const num = Number(pair)
  return Number.isFinite(num) ? num : null
}

export function formatBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return '—'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB']
  let i = 0
  let v = bytes
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(1)} ${units[i]}`
}