import { Component, lazy, Suspense, useEffect } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import { QueryClientProvider } from '@tanstack/react-query'
import { Loading } from '../components/ui'
import { AdminLayout, EmployeeLayout, useMember, WorkspaceLayout, workspacePath } from '../layouts/Shell'
import { can } from '../utils/permissions'
import { AuthGuard, GuestGuard, MembershipGuard, PageMessage, sessionHome } from './guards'
import { queryClient } from './query-client'
import { demoEnabled } from '../services/mode'

const Auth = lazy(() => import('../features/auth/Auth'))
const Onboarding = lazy(() =>
  import('../features/onboarding/Onboarding').then((module) => ({ default: module.Onboarding })),
)
const WorkspacePicker = lazy(() =>
  import('../features/onboarding/Onboarding').then((module) => ({ default: module.WorkspacePicker })),
)
const Dashboard = lazy(() => import('../features/workspace/DashboardPage'))
const Employees = lazy(() => import('../features/employees/Employees'))
const Departments = lazy(() => import('../features/employees/Departments'))
const Attendance = lazy(() => import('../features/attendance/AttendancePage'))
const Shifts = lazy(() => import('../features/shifts/Shifts'))
const Leave = lazy(() => import('../features/leave/LeavePage'))
const Payroll = lazy(() => import('../features/payroll/Payroll'))
const EmployeePortal = lazy(() => import('../features/employee-portal/EmployeePortal'))
const Notifications = lazy(() =>
  import('../features/employee-portal/EmployeePortal').then((module) => ({
    default: module.Notifications,
  })),
)
const Reports = lazy(() =>
  import('../features/workspace/WorkspaceTools').then((module) => ({ default: module.Reports })),
)
const Settings = lazy(() =>
  import('../features/workspace/WorkspaceTools').then((module) => ({ default: module.Settings })),
)
const Help = lazy(() =>
  import('../features/workspace/WorkspaceTools').then((module) => ({ default: module.Help })),
)
const PlatformAdmin = lazy(() => import('../features/platform-admin/PlatformAdmin'))

function ScrollAndTitle() {
  const location = useLocation()
  useEffect(() => {
    document.title = 'Tavernum Workspace'
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname, location.search])
  return null
}

function PayrollGate() {
  const member = useMember()
  return can(member.role, 'payroll') ? (
    <Payroll />
  ) : (
    <PageMessage
      title="Payroll access denied"
      detail="Payroll is available only to authorized accounts."
      to={workspacePath(member)}
      action="Back to overview"
    />
  )
}

function WorkspaceIndex() {
  const member = useMember()
  return <Navigate to={workspacePath(member)} replace />
}

function AppRouter() {
  return (
    <>
      <ScrollAndTitle />
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <main id="main-content" tabIndex={-1}>
        <Suspense fallback={<Loading label="Loading page" />}>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route
              path="/login"
              element={
                <GuestGuard>
                  <Auth key="login" mode="login" />
                </GuestGuard>
              }
            />
            <Route
              path="/register"
              element={
                <GuestGuard>
                  <Auth key="register" mode="register" />
                </GuestGuard>
              }
            />
            <Route path="/forgot-password" element={<Auth key="forgot" mode="forgot-password" />} />
            <Route path="/reset-password" element={<Auth key="reset" mode="reset-password" />} />
            <Route path="/verify-email" element={<Auth key="verify" mode="verify-email" />} />
            <Route path="/invite/:token" element={<Auth key="invite" mode="invite" />} />
            <Route path="/invite" element={<Auth key="invite" mode="invite" />} />
            <Route
              path="/select-workspace"
              element={
                <AuthGuard>
                  {(session) =>
                    session.platformAdmin ? (
                      <Navigate to={sessionHome(session)} replace />
                    ) : (
                      <WorkspacePicker memberships={session.memberships} />
                    )
                  }
                </AuthGuard>
              }
            />
            <Route path="/onboarding" element={<Navigate to="/select-workspace" replace />} />
            <Route
              path="/onboarding/:organizationId/*"
              element={
                <MembershipGuard portal="onboarding">
                  {(member) => <Onboarding key={member.organizationId} member={member} />}
                </MembershipGuard>
              }
            />
            <Route
              path="/workspace/:organizationId"
              element={
                <MembershipGuard portal="workspace">
                  {(member) => <WorkspaceLayout key={member.organizationId} member={member} />}
                </MembershipGuard>
              }
            >
              <Route index element={<WorkspaceIndex />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="employees/*" element={<Employees />} />
              <Route path="departments/*" element={<Departments />} />
              <Route path="attendance/*" element={<Attendance />} />
              <Route path="shifts/*" element={<Shifts />} />
              {demoEnabled && (
                <>
                  <Route path="leave/*" element={<Leave />} />
                  <Route path="payroll/*" element={<PayrollGate />} />
                  <Route path="reports/*" element={<Reports />} />
                  <Route path="notifications" element={<Notifications />} />
                  <Route path="settings/*" element={<Settings />} />
                  <Route path="help" element={<Help />} />
                </>
              )}
              <Route
                path="*"
                element={
                  <PageMessage
                    title="Workspace page unavailable"
                    detail="Use the navigation to open a workspace feature."
                  />
                }
              />
            </Route>
            <Route
              path="/employee"
              element={
                <MembershipGuard portal="employee">
                  {(member) => <EmployeeLayout member={member} />}
                </MembershipGuard>
              }
            >
              <Route index element={<EmployeePortal />} />
              <Route path="*" element={<EmployeePortal />} />
            </Route>
            <Route
              path="/admin"
              element={
                <AuthGuard>
                  {(session) =>
                    session.platformAdmin ? (
                      <AdminLayout />
                    ) : (
                      <PageMessage
                        title="Platform access denied"
                        detail="Only platform administrators can access this area."
                      />
                    )
                  }
                </AuthGuard>
              }
            >
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="*" element={<PlatformAdmin />} />
            </Route>
            <Route
              path="*"
              element={
                <PageMessage
                  title="Page not found"
                  detail="The requested page is unavailable."
                  to="/login"
                  action="Back to sign in"
                />
              }
            />
          </Routes>
        </Suspense>
      </main>
    </>
  )
}

class AppBoundary extends Component<{ children: ReactNode }, { crashed: boolean }> {
  state = { crashed: false }
  static getDerivedStateFromError() {
    return { crashed: true }
  }
  render() {
    return this.state.crashed ? (
      <div className="app-message">
        <h1>Something went wrong</h1>
        <p>Reload the workspace and try again.</p>
        <button type="button" className="app-button" onClick={() => window.location.reload()}>
          Reload workspace
        </button>
      </div>
    ) : (
      this.props.children
    )
  }
}

export default function App() {
  return (
    <AppBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <MotionConfig reducedMotion="user">
            <AppRouter />
          </MotionConfig>
        </BrowserRouter>
      </QueryClientProvider>
    </AppBoundary>
  )
}
