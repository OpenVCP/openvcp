import { useParams, useNavigate } from 'react-router-dom'
import { Button, Space, Tooltip, Typography } from 'antd'
import { ArrowLeftOutlined, ExportOutlined } from '@ant-design/icons'
import { WorkloadTerminal } from '../components/WorkloadTerminal'

/**
 * Full-page console opened from the workloads console dialog ("Open in New
 * Tab"). Renders the same xterm terminal on the whole viewport.
 */
export function ConsolePage() {
  const { name = '' } = useParams()
  const navigate = useNavigate()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: '#0d1117' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 14px',
          background: '#161b22',
          borderBottom: '1px solid #30363d',
          color: '#e6edf3',
        }}
      >
        <Space>
          <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)}>
            Back
          </Button>
          <Typography.Text strong style={{ color: '#e6edf3' }}>
            Console — {decodeURIComponent(name)}
          </Typography.Text>
        </Space>
        <Tooltip title="Open in New Tab">
          <Button
            type="text"
            icon={<ExportOutlined />}
            onClick={() => window.open(`${window.location.origin}/console/${encodeURIComponent(name)}`, '_blank')}
          />
        </Tooltip>
      </div>
      <div style={{ flex: 1, padding: 4, minHeight: 0 }}>
        <WorkloadTerminal name={decodeURIComponent(name)} />
      </div>
    </div>
  )
}