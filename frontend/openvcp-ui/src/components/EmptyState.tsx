import React from 'react'

interface EmptyStateProps {
  title?: string
  description?: string
  icon?: React.ReactNode
}

export function EmptyState({ title = 'No data', description, icon }: EmptyStateProps) {
  return (
    <div
      style={{
        textAlign: 'center',
        padding: '48px 24px',
        color: 'var(--ovcp-text-tertiary)',
      }}
    >
      {icon && (
        <div style={{ fontSize: 40, marginBottom: 16, color: 'var(--ovcp-text-tertiary)' }}>{icon}</div>
      )}
      <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--ovcp-text-secondary)' }}>{title}</div>
      {description && (
        <div style={{ marginTop: 8, fontSize: 13, maxWidth: 480, marginLeft: 'auto', marginRight: 'auto' }}>
          {description}
        </div>
      )}
    </div>
  )
}
