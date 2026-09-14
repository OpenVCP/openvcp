import { useNavigate } from 'react-router-dom'
import { Row, Col, Card, Alert, Space, Button, Statistic } from 'antd'
import { ContainerOutlined, DatabaseOutlined, WarningOutlined, CloudServerOutlined, AppstoreOutlined, ProjectOutlined, SafetyOutlined } from '@ant-design/icons'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import { api } from '../../services/api'
import { PageHeader } from '../../components/PageHeader'

interface DashboardStats {
  hosts: { total: number; healthy: number }
  vms: { total: number; running: number }
  containers: { total: number; running: number }
  tasks: { total: number; running: number; failed: number }
  alerts: { critical: number; warning: number }
}

interface HealthResponse {
  status: string
  components?: Record<string, { status: string }>
}

function healthLabel(status?: string): string {
  if (!status) return 'Unknown'
  if (status === 'UP') return 'Healthy'
  if (status === 'DOWN') return 'Down'
  return status
}

function healthColor(status?: string): string {
  if (status === 'UP') return 'var(--ovcp-success)'
  if (status === 'DOWN') return 'var(--ovcp-error)'
  return 'var(--ovcp-text-tertiary)'
}

function StatCard({ title, value, icon, color, sub, onClick }: { title: string; value: number | string; icon: React.ReactNode; color: string; sub?: string; onClick?: () => void }) {
  return (
    <Card size="small" style={{ cursor: onClick ? 'pointer' : 'default' }} hoverable={!!onClick} onClick={onClick}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 20, color }}>{icon}</span>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 600, color: 'var(--ovcp-text)', lineHeight: 1.2 }}>{value}</div>
          <div style={{ fontSize: 12, color: 'var(--ovcp-text-tertiary)' }}>{title}</div>
        </div>
      </div>
      {sub && <div style={{ marginTop: 8, fontSize: 12, color: 'var(--ovcp-text-tertiary)' }}>{sub}</div>}
    </Card>
  )
}

export function Overview() {
  const navigate = useNavigate()

  const { data, error: statsError, isLoading: statsLoading } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => {
      const response = await api.get('/dashboard/stats')
      return response.data
    },
    refetchInterval: 30000,
    retry: false,
  })

  const { data: health } = useQuery<HealthResponse>({
    queryKey: ['manager-health'],
    queryFn: async () => {
      const response = await axios.get('/actuator/health', { validateStatus: () => true })
      return response.data
    },
    refetchInterval: 15000,
  })

  const stats = data as DashboardStats | undefined
  const dbStatus = health?.components?.db?.status
  const overallStatus = health?.status
  const coreUp =
    health?.components?.livenessState?.status === 'UP' ||
    health?.components?.ping?.status === 'UP' ||
    overallStatus === 'UP'
  const managerStatus = coreUp ? (overallStatus !== 'UP' ? 'Degraded' : 'UP') : overallStatus

  const shortcuts = [
    { label: 'Hosts', icon: <CloudServerOutlined />, path: '/infrastructure/hosts' },
    { label: 'Containers', icon: <ContainerOutlined />, path: '/workloads/containers' },
    { label: 'Virtual Machines', icon: <AppstoreOutlined />, path: '/workloads/vms' },
    { label: 'Tasks', icon: <ProjectOutlined />, path: '/operations/tasks' },
    { label: 'Backups', icon: <SafetyOutlined />, path: '/protection/backups' },
  ]

  return (
    <div>
      <PageHeader title="Overview" subtitle="Platform overview and health status" />

      {statsError && !statsLoading && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Infrastructure statistics not available"
          description="The inventory/dashboard-stats endpoint is not yet implemented in openvcp-manager (NOT_IMPLEMENTED). Host, VM and container counts will appear here once that API exists."
        />
      )}

      <Row gutter={[12, 12]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Hosts" value={stats?.hosts?.total ?? '—'} icon={<DatabaseOutlined />} color="var(--ovcp-primary)" sub={stats ? `Healthy: ${stats.hosts.healthy}` : undefined} onClick={() => navigate('/infrastructure/hosts')} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Virtual Machines" value={stats?.vms?.total ?? '—'} icon={<ContainerOutlined />} color="var(--ovcp-success)" sub={stats ? `Running: ${stats.vms.running}` : undefined} onClick={() => navigate('/workloads/vms')} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Containers" value={stats?.containers?.total ?? '—'} icon={<ContainerOutlined />} color="var(--ovcp-info)" sub={stats ? `Running: ${stats.containers.running}` : undefined} onClick={() => navigate('/workloads/containers')} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Active Alerts" value={stats ? (stats.alerts.critical + stats.alerts.warning) : '—'} icon={<WarningOutlined />} color="var(--ovcp-error)" sub={stats ? `Critical: ${stats.alerts.critical} · Warning: ${stats.alerts.warning}` : undefined} />
        </Col>
      </Row>

      <Card size="small" title="Quick Access" style={{ marginTop: 12 }}>
        <Space wrap size={8}>
          {shortcuts.map((s) => (
            <Button key={s.path} size="small" icon={s.icon} onClick={() => navigate(s.path)}>
              {s.label}
            </Button>
          ))}
        </Space>
      </Card>

      <Card size="small" title="System Health" style={{ marginTop: 12 }}>
        <Row gutter={16}>
          <Col span={12}>
            <Statistic title="OpenVCP Manager" value={healthLabel(managerStatus)} valueStyle={{ color: healthColor(managerStatus), fontSize: 18 }} />
          </Col>
          <Col span={12}>
            <Statistic title="Database" value={healthLabel(dbStatus)} valueStyle={{ color: healthColor(dbStatus), fontSize: 18 }} />
          </Col>
        </Row>
      </Card>
    </div>
  )
}
