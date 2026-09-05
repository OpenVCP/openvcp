import React from 'react'
import { Card, Table } from 'antd'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from './PageHeader'
import { EmptyState } from './EmptyState'

interface DataTablePageProps<T> {
  title: string
  subtitle?: string
  endpoint: string
  queryKey: string
  columns: ColumnType<T>[]
  rowKey?: string
  actions?: React.ReactNode
  emptyTitle?: string
  emptyDescription?: string
  refetchInterval?: number
  pageSize?: number
}

/**
 * Minimalist list page: fetches a collection from the manager API and renders
 * it in a bordered card. When the endpoint is not implemented yet the table
 * shows a clean empty state instead of a bare "No data" grid.
 */
export function DataTablePage<T>({
  title,
  subtitle,
  endpoint,
  queryKey,
  columns,
  rowKey = 'id',
  actions,
  emptyTitle,
  emptyDescription,
  refetchInterval,
  pageSize = 20,
}: DataTablePageProps<T>) {
  const { data, isLoading, error } = useQuery<T[]>({
    queryKey: [queryKey],
    queryFn: async () => {
      const response = await api.get(endpoint)
      const payload = response.data?.data ?? response.data
      return Array.isArray(payload) ? (payload as T[]) : []
    },
    refetchInterval,
  })

  const rows = data ?? []

  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      <Card>
        <Table
          columns={columns}
          dataSource={rows}
          loading={isLoading}
          rowKey={rowKey}
          pagination={{ pageSize }}
          locale={{
            emptyText: error ? (
              <EmptyState
                title="Not available"
                description={`The ${endpoint} endpoint is not implemented yet (NOT_IMPLEMENTED). Data will appear here once the API exists.`}
              />
            ) : (
              <EmptyState title={emptyTitle ?? 'No data'} description={emptyDescription} />
            ),
          }}
        />
      </Card>
    </div>
  )
}
