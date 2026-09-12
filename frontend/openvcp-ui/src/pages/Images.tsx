import { useState } from 'react'
import { Card, Table, Tag, Button, Space, Segmented } from 'antd'
import { ReloadOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import { ColumnType } from 'antd/es/table'
import { api } from '../services/api'
import { PageHeader } from '../components/PageHeader'
import { EmptyState } from '../components/EmptyState'

interface Image {
  id: string
  fingerprint: string
  name: string
  type: string
  description: string
  architecture: string
  createdAt: string
}

const typeColors: Record<string, string> = {
  container: 'blue',
  'virtual-machine': 'purple',
}

export function Images() {
  const [type, setType] = useState<string>('all')

  const { data, isLoading, error, refetch } = useQuery<Image[]>({
    queryKey: ['images', type],
    queryFn: async () => {
      const response = await api.get('/images', { params: type === 'all' ? {} : { type } })
      return (response.data?.data ?? []) as Image[]
    },
    refetchInterval: 30000,
  })

  const columns: ColumnType<Image>[] = [
    {
      title: 'Name',
      dataIndex: 'name',
      key: 'name',
      width: 260,
      render: (v: string) => <span style={{ fontWeight: 500 }}>{v}</span>,
    },
    { title: 'Type', dataIndex: 'type', key: 'type', width: 130, render: (t: string) => <Tag color={typeColors[t] || 'default'}>{t}</Tag> },
    { title: 'Architecture', dataIndex: 'architecture', key: 'architecture', width: 110 },
    { title: 'Description', dataIndex: 'description', key: 'description', ellipsis: true },
    { title: 'Created', dataIndex: 'createdAt', key: 'createdAt', width: 200, render: (v: string) => new Date(v).toLocaleString() },
  ]

  return (
    <div>
      <PageHeader
        title="Images"
        subtitle="OS images available for instance creation"
        actions={
          <Space size={8}>
            <Button size="small" icon={<ReloadOutlined />} onClick={() => refetch()}>Refresh</Button>
          </Space>
        }
      />
      <Card>
        <Segmented
          value={type}
          onChange={(v) => setType(v as string)}
          options={[
            { value: 'all', label: 'All' },
            { value: 'container', label: 'Containers' },
            { value: 'virtual-machine', label: 'Virtual Machines' },
          ]}
          style={{ marginBottom: 16 }}
        />
        <Table
          columns={columns}
          dataSource={data ?? []}
          loading={isLoading}
          rowKey="id"
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          size="small"
          locale={{
            emptyText: error ? (
              <EmptyState title="Not available" description="The /images endpoint returned an error." />
            ) : (
              <EmptyState title="No images" description="No OS images are available in the Incus image store." />
            ),
          }}
        />
      </Card>
    </div>
  )
}