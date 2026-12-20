import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  Activity,
  Bell,
  Building2,
  CalendarDays,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  Clock3,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings2,
  Users,
  Wallet,
  X,
  ClipboardCheck,
  LifeBuoy,
  Landmark,
  ChartNoAxesCombined,
  ListChecks,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { Link, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import { Brand } from '@tavernum/ui/components'
import type { Membership } from '../services/contracts'
import { messageFor } from '../services/api-client'
import { demoEnabled } from '../services/mode'
import { tenantKey, useResource, useSession, useSignOut } from '../services/queries'
import { useQueryClient } from '@tanstack/react-query'
import { Feedback } from '../components/ui'
import { can, type Capability } from '../utils/permissions'
import { useLayoutStore } from './layout-store'

type NavItem = { path: string; title: string; icon: LucideIcon; capability?: Capability }
type NavGroup = { title: string; items: NavItem[] }
export const workspaceNav: NavGroup[] = [
  { title: 'Workspace', items: [{ path: 'dashboard', title: 'Overview', icon: LayoutDashboard }] },
  {
    title: 'Workforce',
    items: [
      { path: 'employees', title: 'Employees', icon: Users },
      { path: 'departments', title: 'Departments', icon: Building2 },
    ],
  },
  {
    title: 'Operations',
    items: [
      { path: 'attendance', title: 'Attendance', icon: Clock3 },
      { path: 'shifts', title: 'Shifts', icon: CalendarRange },
      ...(demoEnabled ? [{ path: 'leave', title: 'Leave', icon: ClipboardCheck }] : []),
    ],
  },
  {
    title: 'Finance & insights',
    items: [
      { path: 'payroll', title: 'Payroll', icon: Wallet, capability: 'payroll' },
      { path: 'reports', title: 'Reports', icon: ChartNoAxesCombined },
    ],
  },
  {
    title: 'Administration',
    items: [
      { path: 'settings', title: 'Settings', icon: Settings2 },
      { path: 'help', title: 'Help', icon: LifeBuoy },
    ],
  },
]
const employeeNav: NavGroup[] = [
  {
    title: 'My workspace',
    items: [
      { path: 'dashboard', title: 'Home', icon: LayoutDashboard },
      { path: 'attendance', title: 'Attendance', icon: Clock3 },
      { path: 'shifts', title: 'Shifts', icon: CalendarDays },
      { path: 'leave', title: 'Leave', icon: ClipboardCheck },
      { path: 'profile', title: 'More', icon: ListChecks },
    ],
  },
  {
    title: 'My account',
    items: [
      { path: 'salary', title: 'Salary', icon: Wallet },
      { path: 'notifications', title: 'Notifications', icon: Bell },
      { path: 'settings', title: 'Settings', icon: Settings2 },
    ],
  },
]
const connectedEmployeeNav: NavGroup[] = [
  {
    title: 'My workspace',
    items: [
      { path: 'dashboard', title: 'Home', icon: LayoutDashboard },
      { path: 'attendance', title: 'Attendance', icon: Clock3 },
      { path: 'shifts', title: 'Shifts', icon: CalendarDays },
      { path: 'profile', title: 'My profile', icon: Users },
    ],
  },
]
const adminNav: NavGroup[] = [
  {
    title: 'Platform',
    items: [
      { path: 'dashboard', title: 'Overview', icon: LayoutDashboard },
      { path: 'organizations', title: 'Organizations', icon: Building2 },
      { path: 'users', title: 'Accounts', icon: Users },
      { path: 'system-health', title: 'System status', icon: Activity },
    ],
  },
]

export function useMember() {
  return useOutletContext<Membership>()
}
export function workspacePath(member: Membership, path = 'dashboard') {
  return '/workspace/' + encodeURIComponent(member.organizationId) + '/' + path
}
export function employeePath(member: Membership, path = 'dashboard') {
  return '/employee/' + path + '?organization=' + encodeURIComponent(member.organizationId)
}

function NavList({
  groups,
  link,
  close,
}: {
  groups: NavGroup[]
  link: (path: string) => string
  close?: () => void
}) {
  return (
    <nav className="shell-nav" aria-label="Workspace navigation">
      {groups.map((group) => (
        <div key={group.title} className="shell-group">
          <p>{group.title}</p>
          {group.items.map(({ path, title, icon: Icon }) => (
            <NavLink key={path} to={link(path)} onClick={close} aria-label={title} title={title}>
              <Icon size={18} />
              <span>{title}</span>
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  )
}

function TenantNotifications({ member, link }: { member: Membership; link: string }) {
  const query = useResource(member.organizationId, 'notifications')
  const unread = query.data?.items.some((item) => !item.read)
  return (
    <Link
      to={link}
      className="app-icon-button shell-notifications"
      aria-label={unread ? 'Notifications, unread messages' : 'Notifications'}
    >
      <Bell size={19} />
      {unread && <i aria-hidden="true" />}
    </Link>
  )
}

function Shell({
  member,
  portal,
  children,
}: {
  member?: Membership
  portal: 'workspace' | 'employee' | 'admin'
  children: ReactNode
}) {
  const session = useSession()
  const signOut = useSignOut()
  const navigate = useNavigate()
  const client = useQueryClient()
  const location = useLocation()
  const { collapsed, toggle } = useLayoutStore()
  const [drawer, setDrawer] = useState(false)
  const [search, setSearch] = useState('')
  const allGroups =
    portal === 'workspace'
      ? demoEnabled
        ? workspaceNav
        : workspaceNav.slice(0, 3)
      : portal === 'employee'
        ? demoEnabled
          ? employeeNav
          : connectedEmployeeNav
        : adminNav
  const groups = allGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.capability || (!!member && can(member.role, item.capability)),
      ),
    }))
    .filter((group) => group.items.length)
  const link = (path: string) =>
    portal === 'admin'
      ? '/admin/' + path
      : portal === 'employee' && member
        ? employeePath(member, path)
        : member
          ? workspacePath(member, path)
          : '/'
  const items = groups.flatMap((group) => group.items)
  const segment = location.pathname.split('/')[portal === 'workspace' ? 3 : 2]
  const label =
    items.find((item) => item.path === segment)?.title ??
    (segment === 'notifications' ? 'Notifications' : 'Workspace')
  const organization = member?.organization ?? 'Platform administration'
  const organizationId = member?.organizationId
  const name = session.data?.name ?? 'Tavernum user'
  const initials = name
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
  const shortName = organization
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
  const matches = search.trim()
    ? items.filter((item) => item.title.toLowerCase().includes(search.trim().toLowerCase())).slice(0, 5)
    : []

  useEffect(() => {
    if (!organizationId) return
    const queryKey = tenantKey(organizationId)
    return () => {
      void client.cancelQueries({ queryKey })
      client.removeQueries({ queryKey })
    }
  }, [client, organizationId])

  function searchFor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!search.trim()) return
    if (matches.length) navigate(link(matches[0].path))
    else if (portal === 'workspace')
      navigate(link('employees') + '?q=' + encodeURIComponent(search.trim()))
    setSearch('')
  }

  const signOutButton = (
    <button
      type="button"
      disabled={signOut.isPending}
      className="app-button secondary small"
      onClick={() =>
        signOut.mutate(undefined, { onSuccess: () => navigate('/login', { replace: true }) })
      }
    >
      <LogOut size={15} />
      {signOut.isPending ? 'Signing out…' : 'Sign out'}
    </button>
  )
  const mark = (
    <Link to={link('dashboard')} className="shell-brand" aria-label="Tavernum workspace">
      <Brand iconOnly={collapsed} />
    </Link>
  )
  const workspaceSwitch = member ? (
    <Link to="/select-workspace" className="workspace-switch">
      <span className="workspace-icon">{shortName}</span>
      <span>
        <strong>{organization}</strong>
        <small>{member.role === 'employee' ? 'Employee portal' : 'Business workspace'}</small>
      </span>
      <ChevronDown size={15} />
    </Link>
  ) : (
    <div className="workspace-switch">
      <span className="workspace-icon">
        <Landmark size={17} />
      </span>
      <span>
        <strong>Tavernum</strong>
        <small>Platform administration</small>
      </span>
    </div>
  )

  return (
    <div className={'app-shell ' + (collapsed ? 'shell-collapsed ' : '') + 'shell-' + portal}>
      <aside className="shell-sidebar">
        {mark}
        {workspaceSwitch}
        <NavList groups={groups} link={link} />
        <div className="shell-side-footer">
          <span className="shell-env-dot" />
          {demoEnabled ? 'Demo workspace' : 'Tavernum'}
        </div>
      </aside>
      <div className="shell-body">
        <header className="shell-topbar">
          <button
            className="app-icon-button desktop-shell-toggle"
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={toggle}
          >
            {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
          </button>
          <Dialog.Root open={drawer} onOpenChange={setDrawer}>
            <Dialog.Trigger className="app-icon-button shell-menu" aria-label="Open navigation">
              <Menu size={21} />
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="app-overlay" />
              <Dialog.Content className="shell-drawer">
                <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
                <Dialog.Description className="sr-only">
                  Choose a page or switch workspaces.
                </Dialog.Description>
                <div className="drawer-title">
                  <Brand />
                  <Dialog.Close className="app-icon-button" aria-label="Close navigation">
                    <X size={20} />
                  </Dialog.Close>
                </div>
                {workspaceSwitch}
                <NavList groups={groups} link={link} close={() => setDrawer(false)} />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <nav className="shell-breadcrumb" aria-label="Breadcrumb">
            <Link to={link('dashboard')}>{portal === 'admin' ? 'Platform' : 'Workspace'}</Link>
            <ChevronRight size={13} />
            <span aria-current="page">{label}</span>
          </nav>
          <form className="shell-search" role="search" onSubmit={searchFor}>
            <Search size={17} />
            <input
              type="search"
              aria-label="Search workspace"
              placeholder="Search workspace…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setSearch('')
              }}
            />
            {search.trim() && (
              <div className="shell-search-results">
                {matches.map((item) => (
                  <Link to={link(item.path)} key={item.path} onClick={() => setSearch('')}>
                    {item.title}
                  </Link>
                ))}
                {!matches.length && portal === 'workspace' && (
                  <button type="submit">Search employees for “{search}”</button>
                )}
                {!matches.length && portal !== 'workspace' && <p>No matching pages.</p>}
              </div>
            )}
          </form>
          {member && demoEnabled && <TenantNotifications member={member} link={link('notifications')} />}
          <details className="shell-account">
            <summary aria-label="Account menu">
              <span className="app-avatar">{initials}</span>
              <div>
                <strong>{name}</strong>
                <small>{member?.role ?? 'Platform admin'}</small>
              </div>
              <ChevronDown size={14} />
            </summary>
            <div className="account-menu">
              {member && (
                <Link className="app-link" to="/select-workspace">
                  Switch workspace <ChevronRight size={14} />
                </Link>
              )}
              {signOutButton}
              {signOut.error && <Feedback error>{messageFor(signOut.error)}</Feedback>}
            </div>
          </details>
        </header>
        <div className="shell-content">{children}</div>
      </div>
      {portal === 'employee' && (
        <nav className="employee-bottom" aria-label="Employee shortcuts">
          {allGroups[0].items.map(({ path, icon: Icon, title }) => (
            <NavLink key={path} to={link(path)}>
              <Icon size={19} />
              <span>{title}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}

export function WorkspaceLayout({ member }: { member: Membership }) {
  return (
    <Shell member={member} portal="workspace">
      <Outlet context={member} />
    </Shell>
  )
}
export function EmployeeLayout({ member }: { member: Membership }) {
  return (
    <Shell member={member} portal="employee">
      <Outlet context={member} />
    </Shell>
  )
}
export function AdminLayout() {
  return (
    <Shell portal="admin">
      <Outlet />
    </Shell>
  )
}
