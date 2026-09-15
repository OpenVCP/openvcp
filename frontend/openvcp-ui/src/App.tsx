import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { Overview } from './pages/dashboard/Overview'
import { Hosts } from './pages/Hosts'
import { Clusters } from './pages/Clusters'
import { Zones } from './pages/Zones'
import { Storage } from './pages/Storage'
import { Networks } from './pages/Networks'
import { Containers } from './pages/Containers'
import { VirtualMachines } from './pages/VirtualMachines'
import { Images } from './pages/Images'
import { Templates } from './pages/Templates'
import { Snapshots } from './pages/Snapshots'
import { Vdcs } from './pages/Vdcs'
import { Pools } from './pages/Pools'
import { Quotas } from './pages/Quotas'
import { Compute } from './pages/Compute'
import { Memory } from './pages/Memory'
import { IpAddresses } from './pages/IpAddresses'
import { Datacenters } from './pages/Datacenters'
import { Tasks } from './pages/Tasks'
import { Jobs } from './pages/Jobs'
import { Migrations } from './pages/Migrations'
import { Recovery } from './pages/Recovery'
import { Users } from './pages/Users'
import { Roles } from './pages/Roles'
import { Organizations } from './pages/Organizations'
import { Projects } from './pages/Projects'
import { Policies } from './pages/Policies'
import { Audit } from './pages/Audit'
import { ApiKeys } from './pages/ApiKeys'
import { Settings } from './pages/Settings'
import { About } from './pages/About'
import { Integrations } from './pages/Integrations'
import { Kubernetes } from './pages/Kubernetes'
import { Login } from './pages/Login'
import { Services } from './pages/Services'
import { ConsolePage } from './pages/Console'
import { ProtectionOverview } from './pages/protection/ProtectionOverview'
import { ProtectionRepositories } from './pages/protection/ProtectionRepositories'
import { ProtectionPolicies } from './pages/protection/ProtectionPolicies'
import { ProtectionJobs } from './pages/protection/ProtectionJobs'
import { ProtectionRuns } from './pages/protection/ProtectionRuns'
import { ProtectionRecoveryPoints } from './pages/protection/ProtectionRecoveryPoints'
import { ProtectionDisasterRecovery } from './pages/protection/ProtectionDisasterRecovery'
import {
  ObservabilityOverview,
  ObservabilityMetrics,
  ObservabilityLogs,
  ObservabilityEvents,
  ObservabilityAlerts,
  ObservabilityHealth,
  ObservabilityCapacity,
} from './pages/observability'
import { useAuthStore } from './store/authStore'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, checkAuth } = useAuthStore()
  useEffect(() => {
    checkAuth()
  }, [checkAuth])
  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore()
  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>
}

export function App() {
  return (
    <Routes>
      <Route element={<PublicRoute><Login /></PublicRoute>} path="/login" />
      <Route
        element={
          <PrivateRoute>
            <AppLayout />
          </PrivateRoute>
        }
      >
        <Route index element={<Overview />} />
        <Route path="overview" element={<Overview />} />
        <Route path="infrastructure/hosts" element={<Hosts />} />
        <Route path="infrastructure/clusters" element={<Clusters />} />
        <Route path="infrastructure/clusters/:clusterId/kubernetes" element={<Kubernetes />} />
        <Route path="infrastructure/zones" element={<Zones />} />
        <Route path="infrastructure/storage" element={<Storage />} />
        <Route path="infrastructure/networks" element={<Networks />} />
        <Route path="infrastructure/datacenters" element={<Datacenters />} />
        <Route path="infrastructure/services" element={<Services />} />
        <Route path="workloads/containers" element={<Containers />} />
        <Route path="workloads/vms" element={<VirtualMachines />} />
        <Route path="workloads/images" element={<Images />} />
        <Route path="workloads/templates" element={<Templates />} />
        <Route path="workloads/snapshots" element={<Snapshots />} />
        <Route path="kubernetes" element={<Kubernetes />} />
        <Route path="workloads/console/:name" element={<ConsolePage />} />
        <Route path="resources/vdcs" element={<Vdcs />} />
        <Route path="resources/pools" element={<Pools />} />
        <Route path="resources/quotas" element={<Quotas />} />
        <Route path="resources/compute" element={<Compute />} />
        <Route path="resources/memory" element={<Memory />} />
        <Route path="resources/ips" element={<IpAddresses />} />
        <Route path="operations/tasks" element={<Tasks />} />
        <Route path="operations/jobs" element={<Jobs />} />
        <Route path="operations/migrations" element={<Migrations />} />
        <Route path="operations/recovery" element={<Recovery />} />
        <Route path="administration/organizations" element={<Organizations />} />
        <Route path="administration/projects" element={<Projects />} />
        <Route path="administration/users" element={<Users />} />
        <Route path="administration/roles" element={<Roles />} />
        <Route path="administration/policies" element={<Policies />} />
        <Route path="administration/audit" element={<Audit />} />
        <Route path="administration/api-keys" element={<ApiKeys />} />
        <Route path="administration/settings" element={<Settings />} />
<Route path="administration/integrations" element={<Integrations />} />
        <Route path="administration/about" element={<About />} />
        <Route path="protection/backups" element={<ProtectionOverview />} />
        <Route path="protection/repositories" element={<ProtectionRepositories />} />
        <Route path="protection/policies" element={<ProtectionPolicies />} />
        <Route path="protection/jobs" element={<ProtectionJobs />} />
        <Route path="protection/runs" element={<ProtectionRuns />} />
        <Route path="protection/recovery-points" element={<ProtectionRecoveryPoints />} />
        <Route path="protection/disaster-recovery" element={<ProtectionDisasterRecovery />} />
        <Route element={<PrivateRoute><ObservabilityOverview /></PrivateRoute>} path="/observability/overview" />
        <Route element={<PrivateRoute><ObservabilityMetrics /></PrivateRoute>} path="/observability/metrics" />
        <Route element={<PrivateRoute><ObservabilityLogs /></PrivateRoute>} path="/observability/logs" />
        <Route element={<PrivateRoute><ObservabilityEvents /></PrivateRoute>} path="/observability/events" />
        <Route element={<PrivateRoute><ObservabilityAlerts /></PrivateRoute>} path="/observability/alerts" />
        <Route element={<PrivateRoute><ObservabilityHealth /></PrivateRoute>} path="/observability/health" />
        <Route element={<PrivateRoute><ObservabilityCapacity /></PrivateRoute>} path="/observability/capacity" />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
