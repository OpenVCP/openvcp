import React from 'react'
import { Card } from 'antd'
import { PageHeader } from './PageHeader'
import { EmptyState } from './EmptyState'

interface SectionPlaceholderProps {
  title: string
  subtitle?: string
  description: string
  actions?: React.ReactNode
}

export function SectionPlaceholder({ title, subtitle, description, actions }: SectionPlaceholderProps) {
  return (
    <div>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      <Card>
        <EmptyState
          icon={<span style={{ fontSize: 32 }}>⚙</span>}
          title={`${title} - coming soon`}
          description={description}
        />
      </Card>
    </div>
  )
}