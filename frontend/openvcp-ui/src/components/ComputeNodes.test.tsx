import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { inventory, NodeMeasurements } from './ComputeNodes'

describe('native node inventory', () => {
  const observed = { visibleCPUs: 2, availableMemoryBytes: 0, availableDiskBytes: 2 ** 30 }

  it('distinguishes missing telemetry from a measured zero', () => {
    const markup = renderToStaticMarkup(<NodeMeasurements node={{ id: 'a', state: 'ONLINE', observed }} />)
    expect(markup).toContain('0 GiB memory')
    expect(markup).toContain('1 GiB disk')
    expect(renderToStaticMarkup(<NodeMeasurements node={{ id: 'a', state: 'ONLINE' }} />)).toBe('Unavailable')
  })

  it.each(['OFFLINE', 'DEGRADED', 'MAINTENANCE'] as const)('hides stale counters for %s', state => {
    expect(renderToStaticMarkup(<NodeMeasurements node={{ id: 'a', state, observed }} />)).toBe('Unavailable')
  })

  it('rejects malformed data instead of displaying an empty cluster', () => {
    expect(inventory.safeParse({}).success).toBe(false)
    expect(inventory.safeParse({ data: [{ id: 'a', state: 'ONLINE', observed: { ...observed, visibleCPUs: -1 } }] }).success).toBe(false)
    expect(inventory.parse({ data: [] }).data).toEqual([])
  })
})
