import { Component, lazy, Suspense, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDownRight, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, CircleHelp,
  Clock3, LayoutGrid, Search, Settings, Users, Wallet,
} from 'lucide-react'
import { metrics, payroll, people, schedule } from '../data/demo'
import { Brand } from './Shared'

export const views = ['Overview', 'Employees', 'Attendance', 'Scheduling', 'Payroll'] as const
export type View = typeof views[number]
const viewIcons = [LayoutGrid, Users, Clock3, CalendarDays, Wallet]
const metricIcons = [Users, Clock3, CalendarDays, LayoutGrid]

export function Avatar({ person }: { person: (typeof people)[number] }) {
  return <span aria-hidden="true" className={'avatar ' + person.color}>{person.initials}</span>
}

const ChartGraphic = lazy(() => import('./AttendanceChartGraphic'))

class ChartErrorBoundary extends Component<{ children: ReactNode; compact: boolean }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <div className={'chart chart-loading ' + (this.props.compact ? 'chart-compact' : '')} role="status">Chart unavailable. Refresh to try again.</div>
  }
}

export function AttendanceChart({ compact = false, insight = false }: { compact?: boolean; insight?: boolean }) {
  return <ChartErrorBoundary compact={compact}><Suspense fallback={<div className={'chart chart-loading ' + (compact ? 'chart-compact' : '')} role="status">Loading chart…</div>}>
    <ChartGraphic compact={compact} insight={insight} />
  </Suspense></ChartErrorBoundary>
}

export function Directory({ compact = false }: { compact?: boolean }) {
  const [query, setQuery] = useState('')
  const list = compact ? people.slice(0, 3) : people.filter(person => [person.name, person.department, person.role].some(term => term.toLowerCase().includes(query.trim().toLowerCase())))
  return <div className="widget directory">
    <div className="widget-head"><strong>Employee directory</strong>{compact ? <Users size={15} /> : <label className="search"><Search size={13} /><input aria-label="Search employees" placeholder="Search employees" value={query} onChange={event => setQuery(event.target.value)} /></label>}</div>
    {list.length ? <ul>{list.map(person => <li key={person.name}><Avatar person={person} /><div><b>{person.name}</b><small>{person.role}</small></div><span className="pill">{person.department}</span></li>)}</ul> : <p role="status" className="demo-empty">No employees match “{query}”.</p>}
  </div>
}

export function Schedule({ compact = false }: { compact?: boolean }) {
  return <div className="widget schedule">
    <div className="widget-head"><strong>{compact ? 'Weekly schedule' : 'Shift calendar'}</strong><span><CalendarDays size={13} /> 10–14 August</span></div>
    <div className="schedule-grid">{schedule.map(day => <div key={day.day}><small>{day.day}</small><b>{day.date}</b>{day.shifts.map(shift => <span key={shift} className={shift === 'Closing' ? 'closing' : ''}>{shift}</span>)}</div>)}</div>
  </div>
}

export function Payroll({ compact = false }: { compact?: boolean }) {
  return <div className="widget payroll">
    <div className="widget-head"><strong>{compact ? 'Salary breakdown' : 'Payroll breakdown'}</strong><Wallet size={15} /></div>
    {!compact && <div className="pay-employee"><Avatar person={people[0]} /><div><b>{people[0].name}</b><small>August payroll · Sample record</small></div></div>}
    <dl>{payroll.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </div>
}

export function Leave({ interactive = false }: { interactive?: boolean }) {
  const [decision, setDecision] = useState<'approved' | 'declined' | null>(null)
  return <div className="widget leave">
    <div className="widget-head"><strong>Leave request</strong><CalendarDays size={15} /></div>
    <div className="pay-employee"><Avatar person={people[3]} /><div><b>Isha Kapoor</b><small>Annual leave · 17–18 August</small></div></div>
    {interactive && !decision ? <div className="leave-actions"><button type="button" onClick={() => setDecision('declined')}>Decline</button><button type="button" onClick={() => setDecision('approved')}>Approve</button></div> : <div className="leave-actions"><span className="pill" role="status">{decision ? 'Request ' + decision : 'Approved'}</span>{decision && <button type="button" onClick={() => setDecision(null)}>Reset</button>}</div>}
  </div>
}

function AttendancePanel({ compact = false }: { compact?: boolean }) {
  return <div className="widget attendance-panel"><div className="widget-head"><strong>Weekly attendance</strong><span>This week <ChevronDown size={12} /></span></div><div className="chart-legend"><span>Present</span><span>Scheduled</span></div><AttendanceChart compact={compact} /></div>
}

function AttendanceTable() {
  return <div className="widget recent-attendance"><div className="widget-head"><strong>Recent check-ins</strong><Clock3 size={14} /></div><ul>{people.map(person => <li key={person.name}><Avatar person={person} /><b>{person.name}</b><span>{person.time}</span><span className={'pill ' + (person.status === 'Late' ? 'pill-amber' : '')}>{person.status}</span></li>)}</ul></div>
}

function DashboardContent({ view, compact }: { view: View; compact: boolean }) {
  if (view === 'Employees') return <Directory />
  if (view === 'Scheduling') return <Schedule />
  if (view === 'Payroll') return <Payroll />
  if (view === 'Attendance') return <div className="dash-columns"><AttendancePanel /><AttendanceTable /></div>
  return <>
    <div className="metrics">{metrics.map((metric, index) => {
      const Icon = metricIcons[index]
      return <div className="metric" key={metric.label}><span><Icon size={11} />{metric.label}</span><strong>{metric.value}</strong><small>{index === 0 && <ArrowUpRight size={9} />}{metric.detail}</small></div>
    })}</div>
    {compact ? <div className="dash-columns"><AttendancePanel compact /><div className="widget shift-list"><div className="widget-head"><strong>Today’s shifts</strong><CalendarDays size={12} /></div>{schedule[0].shifts.map((shift, index) => <div key={shift}><span className={'shift-accent ' + (index ? 'shift-gold' : '')} /><div><b>{shift} shift</b><small>{index ? '02:00 PM – 10:00 PM' : '08:00 AM – 04:00 PM'}</small></div></div>)}<div className="dash-pay"><Wallet size={12} /><div><b>August payroll</b><small>₹8,42,500 · Draft</small></div></div></div></div> : <div className="dash-columns"><AttendancePanel /><AttendanceTable /></div>}
  </>
}

export function Dashboard({ view = 'Overview', compact = false, onViewChange }: { view?: View; compact?: boolean; onViewChange?: (view: View) => void }) {
  const reduceMotion = useReducedMotion()
  return <div className={'dashboard ' + (compact ? 'dashboard-compact' : '')}>
    <div className="dash-browser"><span className="dash-dots" aria-hidden="true"><i /><i /><i /></span><span className="dash-address">app.tavernum.com</span><span className="dash-demo">Demo workspace</span></div>
    <div className="dash-layout">
      <aside className="dash-sidebar" aria-label="Workspace sidebar">
        <Brand /><div className="dash-workspace"><span>J</span><div><b>Juniper Studio</b><small>Workspace</small></div><ChevronDown size={10} /></div>
        <div className="dash-nav">{views.map((item, index) => {
          const Icon = viewIcons[index]
          const content = <><Icon size={13} /><span>{item}</span></>
          return onViewChange ? <button key={item} type="button" className={item === view ? 'selected' : ''} aria-pressed={item === view} onClick={() => onViewChange(item)}>{content}</button> : <span key={item} className={item === view ? 'selected' : ''}>{content}</span>
        })}</div>
        <div className="dash-side-meta"><span><Settings size={12} />Settings</span><span><CircleHelp size={12} />Help centre</span></div>
      </aside>
      <div className="dash-main">
        <div className="dash-top"><span>Workspace <ArrowDownRight size={10} /> {view}</span><span><Bell size={13} /><Avatar person={people[0]} /></span></div>
        <AnimatePresence mode="wait" initial={false}><motion.div key={view} className="dash-content" initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.15 }}>
          <div className="dash-greeting"><div><h3>{view === 'Overview' ? 'Workforce overview' : view}</h3><p>{view === 'Overview' ? 'Here’s what’s happening with your team today.' : 'Juniper Studio · Sample data'}</p></div><span className="dash-date"><CalendarDays size={12} /> 10 August 2026</span></div>
          <DashboardContent view={view} compact={compact} />
          {compact && <div className="widget dash-team"><div><strong>Team activity</strong><small>Latest check-ins</small></div><div className="avatar-stack">{people.slice(0, 4).map(person => <Avatar key={person.name} person={person} />)}</div></div>}
        </motion.div></AnimatePresence>
      </div>
    </div>
  </div>
}

export function ApprovedNotice() {
  return <div className="approved-notice"><span><Check size={17} strokeWidth={2.5} /></span><div><b>Leave approved</b><small>Isha Kapoor · 17–18 Aug</small></div></div>
}
