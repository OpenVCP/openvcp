import { useEffect, useMemo, useState } from 'react'
import { Outlet, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu, Avatar, Dropdown, Space, Tooltip } from 'antd'
import { useQuery } from '@tanstack/react-query'
import axios from 'axios'
import {
  UserOutlined,
  LogoutOutlined,
  SettingOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  ContainerOutlined,
  CloudServerOutlined,
  AppstoreOutlined,
  LeftOutlined,
  RightOutlined,
  HddOutlined,
  GlobalOutlined,
  TeamOutlined,
  SafetyOutlined,
  InfoCircleOutlined,
  ApiOutlined,
  MonitorOutlined,
  BarChartOutlined,
  FileTextOutlined,
  WarningOutlined,
  HeartOutlined,
} from '@ant-design/icons'
import { useAuthStore } from '../store/authStore'
import { useUIStore } from '../store/uiStore'

const { Header, Sider, Content, Footer } = Layout

const menuItems = [
  { key: '/overview', icon: <DashboardOutlined />, label: 'Overview' },
  {
    key: 'infrastructure',
    icon: <DatabaseOutlined />,
    label: 'Infrastructure',
    children: [
      { key: '/infrastructure/hosts', label: 'Hosts', icon: <CloudServerOutlined /> },
      { key: '/infrastructure/clusters', label: 'Clusters', icon: <AppstoreOutlined /> },
      { key: '/infrastructure/zones', label: 'Zones', icon: <GlobalOutlined /> },
      { key: '/infrastructure/storage', label: 'Storage', icon: <HddOutlined /> },
      { key: '/infrastructure/networks', label: 'Networks', icon: <GlobalOutlined /> },
      { key: '/infrastructure/services', label: 'Services', icon: <MonitorOutlined /> },
    ],
  },
  {
    key: 'workloads',
    icon: <CloudServerOutlined />,
    label: 'Workloads',
    children: [
      { key: '/workloads/containers', label: 'Containers', icon: <ContainerOutlined /> },
      { key: '/workloads/vms', label: 'Virtual Machines', icon: <ContainerOutlined /> },
      { key: '/workloads/console', label: 'Console', icon: <BarChartOutlined /> },
    ],
  },
  { key: '/resources/vdcs', icon: <AppstoreOutlined />, label: 'Resources' },
  { key: '/operations/tasks', icon: <DashboardOutlined />, label: 'Operations' },
  {
    key: 'observability',
    icon: <MonitorOutlined />,
    label: 'Observability',
    children: [
      { key: '/observability/overview', label: 'Overview', icon: <BarChartOutlined /> },
      { key: '/observability/metrics', label: 'Metrics', icon: <FileTextOutlined /> },
      { key: '/observability/logs', label: 'Logs', icon: <FileTextOutlined /> },
      { key: '/observability/events', label: 'Events', icon: <WarningOutlined /> },
      { key: '/observability/alerts', label: 'Alerts', icon: <WarningOutlined /> },
      { key: '/observability/health', label: 'Health', icon: <HeartOutlined /> },
      { key: '/observability/capacity', label: 'Capacity', icon: <DatabaseOutlined /> },
    ],
  },
  {
    key: 'administration',
    icon: <SettingOutlined />,
    label: 'Administration',
    children: [
      { key: '/administration/users', label: 'Users', icon: <TeamOutlined /> },
      { key: '/administration/roles', label: 'Roles', icon: <SafetyOutlined /> },
      { key: '/administration/api-keys', label: 'API Keys', icon: <ApiOutlined /> },
      { key: '/administration/settings', label: 'Settings', icon: <SettingOutlined /> },
      { key: '/administration/integrations', label: 'Integrations', icon: <ApiOutlined /> },
      { key: '/administration/about', label: 'About', icon: <InfoCircleOutlined /> },
    ],
  },
]

const routeMap: Record<string, string> = {
  '/': '/overview',
  '/overview': '/overview',
  '/infrastructure/hosts': '/infrastructure/hosts',
  '/infrastructure/clusters': '/infrastructure/clusters',
  '/infrastructure/zones': '/infrastructure/zones',
  '/infrastructure/storage': '/infrastructure/storage',
  '/infrastructure/networks': '/infrastructure/networks',
  '/infrastructure/services': '/infrastructure/services',
  '/workloads/containers': '/workloads/containers',
  '/workloads/vms': '/workloads/vms',
  '/workloads/console': '/workloads/console',
  '/resources/vdcs': '/resources/vdcs',
  '/operations/tasks': '/operations/tasks',
  '/administration/users': '/administration/users',
  '/administration/roles': '/administration/roles',
  '/administration/api-keys': '/administration/api-keys',
  '/administration/settings': '/administration/settings',
  '/administration/integrations': '/administration/integrations',
  '/administration/about': '/administration/about',
  '/observability/overview': '/observability/overview',
  '/observability/metrics': '/observability/metrics',
  '/observability/logs': '/observability/logs',
  '/observability/events': '/observability/events',
  '/observability/alerts': '/observability/alerts',
  '/observability/health': '/observability/health',
  '/observability/capacity': '/observability/capacity',
}

const groupByKey: Record<string, string> = {
  '/infrastructure/hosts': 'infrastructure',
  '/infrastructure/clusters': 'infrastructure',
  '/infrastructure/zones': 'infrastructure',
  '/infrastructure/storage': 'infrastructure',
  '/infrastructure/networks': 'infrastructure',
  '/infrastructure/services': 'infrastructure',
  '/workloads/containers': 'workloads',
  '/workloads/vms': 'workloads',
  '/workloads/console': 'workloads',
  '/administration/users': 'administration',
  '/administration/roles': 'administration',
  '/administration/api-keys': 'administration',
  '/administration/settings': 'administration',
  '/administration/integrations': 'administration',
  '/administration/about': 'administration',
  '/observability/overview': 'observability',
  '/observability/metrics': 'observability',
  '/observability/logs': 'observability',
  '/observability/events': 'observability',
  '/observability/alerts': 'observability',
  '/observability/health': 'observability',
  '/observability/capacity': 'observability',
}

export function AppLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, logout } = useAuthStore()
  const { collapsed, toggleCollapsed } = useUIStore()

  const { data: health } = useQuery({
    queryKey: ['manager-health'],
    queryFn: async () => {
      const response = await axios.get('/actuator/health', { validateStatus: () => true })
      return response.data
    },
    refetchInterval: 15000,
  })
  const reachable = !!health
  const coreUp =
    health?.components?.livenessState?.status === 'UP' ||
    health?.components?.ping?.status === 'UP' ||
    health?.status === 'UP'
  const online = reachable && coreUp
  const degraded = online && health?.status !== 'UP'
  const statusLabel = !online ? 'Offline' : degraded ? 'Degraded' : 'Online'
  const statusColor = !online ? 'var(--ovcp-error)' : degraded ? 'var(--ovcp-warning)' : 'var(--ovcp-success)'

  const selectedKey = routeMap[location.pathname] || '/overview'
  const [openKeys, setOpenKeys] = useState<string[]>(() => {
    const group = groupByKey[selectedKey]
    return group ? [group] : []
  })

  useEffect(() => {
    const group = groupByKey[selectedKey]
    if (group) {
      setOpenKeys((current) => Array.from(new Set([...current, group])))
    }
  }, [selectedKey])

  const handleMenuClick = ({ key }: { key: string }) => {
    if (key !== location.pathname) {
      navigate(key)
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const userMenuItems = useMemo(
    () => [
      { key: 'profile', label: 'Profile', icon: <UserOutlined />, onClick: () => navigate('/administration/settings') },
      { key: 'preferences', label: 'Preferences', icon: <SettingOutlined />, onClick: () => navigate('/administration/settings') },
      { key: 'about', label: 'About', icon: <InfoCircleOutlined />, onClick: () => navigate('/administration/about') },
      { type: 'divider' as const },
      { key: 'logout', label: 'Logout', icon: <LogoutOutlined />, danger: true, onClick: handleLogout },
    ],
    [navigate]
  )

  const brand = (
    <Space size={10}>
      <img src="/logo_openvcp.png" alt="OpenVCP" style={{ height: 30, width: 'auto' }} />
      <span
        style={{
          fontSize: 18,
          fontWeight: 700,
          color: 'var(--ovcp-text)',
          letterSpacing: '0.3px',
          whiteSpace: 'nowrap',
        }}
      >
        OpenVCP
      </span>
    </Space>
  )

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={240}
        collapsedWidth={72}
        theme="dark"
        style={{ background: 'var(--ovcp-sidebar-bg)', height: '100vh', position: 'fixed', left: 0, top: 0, zIndex: 100 }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
          <Menu
            mode="inline"
            theme="dark"
            selectedKeys={[selectedKey]}
            openKeys={openKeys}
            onOpenChange={(keys) => setOpenKeys(keys as string[])}
            onClick={handleMenuClick}
            items={menuItems}
            style={{ borderRight: 'none', flex: 1, overflowY: 'auto', paddingTop: 16 }}
          />
          <div
            style={{
              borderTop: '1px solid var(--ovcp-border)',
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              flexShrink: 0,
            }}
          >
            <Tooltip title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              <button
                onClick={toggleCollapsed}
                style={{
                  padding: 8,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--ovcp-text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                {collapsed ? <RightOutlined /> : <LeftOutlined />}
                {!collapsed && <span style={{ fontSize: 13 }}>Collapse</span>}
              </button>
            </Tooltip>
            <Tooltip title="Logout">
              <button
                onClick={handleLogout}
                style={{
                  padding: 8,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--ovcp-text-secondary)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginLeft: collapsed ? 'auto' : 'auto',
                }}
              >
                <LogoutOutlined />
                {!collapsed && <span style={{ fontSize: 13 }}>Logout</span>}
              </button>
            </Tooltip>
          </div>
        </div>
      </Sider>
      <Layout style={{ marginLeft: collapsed ? 72 : 240, transition: 'margin-left 0.2s' }}>
        <Header
          style={{
            padding: '0 24px',
            height: 56,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--ovcp-header-bg)',
            borderBottom: '1px solid var(--ovcp-border)',
            position: 'sticky',
            top: 0,
            zIndex: 50,
          }}
        >
          {brand}
          <Space size={16}>
            <Tooltip title={statusLabel === 'Offline' ? 'Manager unreachable' : `Manager ${statusLabel.toLowerCase()}`}>
              <Space size={6}>
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: statusColor,
                    display: 'inline-block',
                  }}
                />
                <span style={{ fontSize: 12, color: 'var(--ovcp-text-secondary)' }}>
                  {statusLabel}
                </span>
              </Space>
            </Tooltip>
            <span style={{ width: 1, height: 24, background: '#fafafa', opacity: 0.15 }} />
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight">
              <Space style={{ cursor: 'pointer' }}>
                <Avatar size={32} icon={<UserOutlined />} style={{ background: 'var(--ovcp-primary)' }} />
                <span
                  style={{
                    maxWidth: 150,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    color: 'var(--ovcp-text)',
                  }}
                >
                  {user?.displayName || user?.username || 'User'}
                </span>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ padding: 24, background: 'var(--ovcp-bg)', minHeight: 'calc(100vh - 96px)' }}>
          <Outlet />
        </Content>
        <Footer
          style={{
            height: 40,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '0 24px',
            background: 'var(--ovcp-bg)',
            borderTop: '1px solid var(--ovcp-border)',
            color: 'var(--ovcp-text-tertiary)',
            fontSize: 12,
          }}
        >
          <span>OpenVCP Administrator</span>
          <span>v1.0.0</span>
        </Footer>
      </Layout>
    </Layout>
  )
}
