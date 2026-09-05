import { useNavigate } from 'react-router-dom'
import { Row, Col, Card, Statistic, Alert, Space, Button } from 'antd'
import { ContainerOutlined, DatabaseOutlined, WarningOutlined, ClockCircleOutlined, CloudServerOutlined, AppstoreOutlined, ProjectOutlined } from '@ant-design/icons'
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

function StatCard({ title, value, icon, color, suffix, onClick }: { title: string; value: number | string; icon: React.ReactNode; color: string; suffix?: string; onClick?: () => void }) {
  return (
    <Card style={{ textAlign: 'center', cursor: onClick ? 'pointer' : 'default' }} hoverable={!!onClick} onClick={onClick}>
      <Statistic value={value} prefix={icon} suffix={suffix} valueStyle={{ fontSize: 28, color }} />
      <div style={{ marginTop: 8, color: 'var(--ovcp-text-tertiary)', fontSize: 13 }}>{title}</div>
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

      <Row gutter={[16, 16]}>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Hosts" value={stats?.hosts?.total ?? '—'} icon={<DatabaseOutlined />} color="var(--ovcp-primary)" suffix={stats ? `Healthy: ${stats?.hosts?.healthy ?? 0}` : undefined} onClick={() => navigate('/infrastructure/hosts')} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Virtual Machines" value={stats?.vms?.total ?? '—'} icon={<ContainerOutlined />} color="var(--ovcp-success)" suffix={stats ? `Running: ${stats?.vms?.running ?? 0}` : undefined} onClick={() => navigate('/workloads/vms')} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Containers" value={stats?.containers?.total ?? '—'} icon={<ContainerOutlined />} color="var(--ovcp-info)" suffix={stats ? `Running: ${stats?.containers?.running ?? 0}` : undefined} onClick={() => navigate('/workloads/containers')} />
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <StatCard title="Active Alerts" value={stats ? (stats?.alerts?.critical ?? 0) + (stats?.alerts?.warning ?? 0) : '—'} icon={<WarningOutlined />} color="var(--ovcp-error)" suffix={stats ? `Critical: ${stats?.alerts?.critical ?? 0}, Warning: ${stats?.alerts?.warning ?? 0}` : undefined} />
        </Col>
      </Row>

      <Card title="Quick Access" style={{ marginTop: 16 }}>
        <Space wrap>
          {shortcuts.map((s) => (
            <Button key={s.path} icon={s.icon} onClick={() => navigate(s.path)}>
              {s.label}
            </Button>
          ))}
        </Space>
      </Card>

      <Card title="System Health" style={{ marginTop: 16 }}>
        <Row gutter={16} style={{ padding: 16 }}>
          <Col span={12}>
            <Statistic title="OpenVCP Manager" value={healthLabel(managerStatus)} prefix={<ClockCircleOutlined />} valueStyle={{ color: healthColor(managerStatus) }} />
          </Col>
          <Col span={12}>
            <Statistic title="Database" value={healthLabel(dbStatus)} valueStyle={{ color: healthColor(dbStatus) }} />
          </Col>
        </Row>
      </Card>
    </div>
  )
}
