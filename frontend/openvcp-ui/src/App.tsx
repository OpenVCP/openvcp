import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppLayout } from './layouts/AppLayout'
import { Overview } from './pages/dashboard/Overview'
import { Hosts } from './pages/Hosts'
import { Storage } from './pages/Storage'
import { Networks } from './pages/Networks'
import { Containers } from './pages/Containers'
import { VirtualMachines } from './pages/VirtualMachines'
import { Vdcs } from './pages/Vdcs'
import { Tasks } from './pages/Tasks'
import { Users } from './pages/Users'
import { Roles } from './pages/Roles'
import { ApiKeys } from './pages/ApiKeys'
import { Settings } from './pages/Settings'
import { Integrations } from './pages/Integrations'
import { About } from './pages/About'
import { Login } from './pages/Login'
import { ConsolePage } from './pages/Console'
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
        <Route path="infrastructure/storage" element={<Storage />} />
        <Route path="infrastructure/networks" element={<Networks />} />
        <Route path="workloads/containers" element={<Containers />} />
        <Route path="workloads/vms" element={<VirtualMachines />} />
        <Route path="resources/vdcs" element={<Vdcs />} />
        <Route path="operations/tasks" element={<Tasks />} />
        <Route path="administration/users" element={<Users />} />
        <Route path="administration/roles" element={<Roles />} />
        <Route path="administration/api-keys" element={<ApiKeys />} />
        <Route path="administration/settings" element={<Settings />} />
        <Route path="administration/integrations" element={<Integrations />} />
        <Route path="administration/about" element={<About />} />
      </Route>
      <Route element={<PrivateRoute><ConsolePage /></PrivateRoute>} path="/console/:name" />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
