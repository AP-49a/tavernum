import {
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  Clock3,
  Plus,
  Users,
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { PageHeading, Panel, QueryState, Status, Empty, ActionLink } from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { demoEnabled } from '../../services/mode'
import { useSummary } from '../../services/queries'
import { currentWorkDate, formatDate, formatPeriod, money } from '../../utils/format'
import { can } from '../../utils/permissions'
import type { Summary } from '../../services/contracts'

export function AttendanceTrend({ rows }: { rows: Summary['week'] }) {
  return (
    <div
      className="app-chart"
      role="img"
      aria-label={
        'Weekly attendance. ' +
        rows.map((row) => row.label + ': ' + row.present + ' present of ' + row.scheduled).join(', ')
      }
    >
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 560, height: 214 }}>
        <AreaChart
          accessibilityLayer={false}
          data={rows}
          margin={{ top: 12, right: 12, left: -7, bottom: 3 }}
        >
          <CartesianGrid vertical={false} stroke="#e7ebe4" strokeDasharray="4 4" />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tickMargin={11}
            tick={{ fill: 'var(--muted)', fontSize: 'var(--type-small)', fontWeight: 550 }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 'var(--type-small)', fontWeight: 550 }}
            width={36}
          />
          <Tooltip />
          <Area
            type="monotone"
            name="Scheduled"
            dataKey="scheduled"
            stroke="#8da58b"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            fill="transparent"
            isAnimationActive={false}
          />
          <Area
            type="monotone"
            name="Present"
            dataKey="present"
            stroke="#34755b"
            strokeWidth={2.5}
            fill="#dfeadf"
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

function TodayShifts({ shifts, to }: { shifts: Summary['shifts']; to: string }) {
  return (
    <Panel
      title="Today’s shifts"
      detail="Published assignments"
      action={<ActionLink to={to}>Schedule</ActionLink>}
    >
      {shifts.length ? (
        <div className="dashboard-list">
          {shifts.map((shift) => (
            <div key={shift.id}>
              <span className="shift-edge" />
              <div>
                <strong>{shift.employee}</strong>
                <small>{shift.title}</small>
              </div>
              <span>{shift.time}</span>
            </div>
          ))}
        </div>
      ) : (
        <Empty title="No published shifts" detail="Published assignments will appear here." />
      )}
    </Panel>
  )
}

export default function DashboardPage() {
  const member = useMember()
  const summary = useSummary(member.organizationId)
  const path = (value: string) => workspacePath(member, value)
  return (
    <>
      <PageHeading
        title="Workforce overview"
        description={
          demoEnabled
            ? 'See attendance, schedules and requests across your workspace.'
            : 'See your team and get to the records you manage.'
        }
        actions={
          <>
            <span className="context-date">
              <CalendarDays size={16} />
              {formatDate(summary.data?.date ?? currentWorkDate(), {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            {can(member.role, 'employees:write') && (
              <Link to={path('employees/new')} className="app-button">
                <Plus size={17} />
                Add employee
              </Link>
            )}
          </>
        }
      />
      <QueryState query={summary}>
        {(data) => {
          if (!demoEnabled)
            return (
              <div className="dashboard-grid">
                <Panel
                  title="People"
                  detail="Active employee records in this workspace"
                  action={<ActionLink to={path('employees')}>Employees</ActionLink>}
                >
                  <div className="pay-snapshot">
                    <strong>{data.people}</strong>
                  </div>
                </Panel>
                <Panel
                  title="Departments"
                  detail="Active employees by department"
                  action={<ActionLink to={path('departments')}>Departments</ActionLink>}
                >
                  <div className="dashboard-list">
                    {data.departments.map((department) => (
                      <div key={department.name}>
                        <strong>{department.name}</strong>
                        <span>{department.count}</span>
                      </div>
                    ))}
                  </div>
                </Panel>
                <Panel
                  title="Present today"
                  detail="Employees with a recorded check-in"
                  action={<ActionLink to={path('attendance/daily')}>Attendance log</ActionLink>}
                >
                  <div className="pay-snapshot">
                    <strong>{data.current.present}</strong>
                  </div>
                </Panel>
                <TodayShifts shifts={data.shifts} to={path('shifts')} />
                {data.holidays.length > 0 && (
                  <Panel title="Upcoming holidays">
                    <div className="dashboard-list">
                      {data.holidays.map((holiday) => (
                        <div key={holiday.id}>
                          <strong>{holiday.title}</strong>
                          <span>{formatDate(holiday.date)}</span>
                        </div>
                      ))}
                    </div>
                  </Panel>
                )}
              </div>
            )
          const metrics = [
            {
              name: 'Active employees',
              value: data.people,
              note: 'Active workforce',
              icon: Users,
              tone: 'mint',
              to: 'employees',
            },
            {
              name: 'Present today',
              value: data.current.present,
              note: 'Includes late and half-day records',
              icon: CircleCheck,
              tone: 'mint',
              to: 'attendance/daily',
            },
            {
              name: 'Absent today',
              value: data.current.absent,
              note: data.current.unrecorded + ' not recorded',
              icon: Clock3,
              tone: 'sand',
              to: 'attendance/daily',
            },
            {
              name: 'On leave today',
              value: data.current.leave,
              note: data.approvals + ' approvals pending',
              icon: ClipboardCheck,
              tone: 'sand',
              to: 'leave/requests',
            },
          ]
          return (
            <div className="dashboard-stack">
              <div className="workspace-metrics">
                {metrics.map(({ name, value, note, icon: Icon, tone, to }) => (
                  <Link to={path(to)} className="workspace-metric" key={name}>
                    <div>
                      <span className={'metric-icon ' + tone}>
                        <Icon size={18} />
                      </span>
                      <ArrowUpRight size={15} />
                    </div>
                    <span>{name}</span>
                    <strong>{value}</strong>
                    <small>{note}</small>
                  </Link>
                ))}
              </div>
              <div className="dashboard-grid">
                <Panel
                  title="Attendance trend"
                  detail="Present employees alongside scheduled headcount."
                  action={<span className="context-date compact">Last 7 days</span>}
                >
                  <AttendanceTrend rows={data.week} />
                  <div className="workspace-chart-legend">
                    <span>
                      <i />
                      Present
                    </span>
                    <span>
                      <i />
                      Scheduled
                    </span>
                  </div>
                </Panel>
                <TodayShifts shifts={data.shifts} to={path('shifts')} />
              </div>
              <div className="dashboard-grid dashboard-grid-lower">
                <Panel
                  title="Recent activity"
                  action={<ActionLink to={path('notifications')}>Notifications</ActionLink>}
                >
                  {data.activity.length ? (
                    <div className="dashboard-list">
                      {data.activity.map((item) => (
                        <div key={item.id}>
                          <span className="metric-icon mint">
                            <Clock3 size={16} />
                          </span>
                          <div>
                            <strong>{item.title}</strong>
                            <small>{item.detail}</small>
                            {item.dueDate && (
                              <small className="due-date">Due {formatDate(item.dueDate)}</small>
                            )}
                          </div>
                          <span>{formatDate(item.date, { day: 'numeric', month: 'short' })}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty
                      title="No recent activity"
                      detail="Updates from your workspace will appear here."
                    />
                  )}
                </Panel>
                <Panel title="Upcoming holidays">
                  {data.holidays.length ? (
                    <div className="dashboard-list">
                      {data.holidays.map((holiday) => (
                        <div key={holiday.id}>
                          <CalendarDays size={17} />
                          <strong>{holiday.title}</strong>
                          <span>{formatDate(holiday.date, { day: 'numeric', month: 'short' })}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty title="No upcoming holidays" detail="Add a holiday in Leave." />
                  )}
                </Panel>
                <Panel title="Department distribution">
                  {data.departments.length ? (
                    <div className="department-bars">
                      {data.departments.map((dept) => (
                        <div key={dept.name}>
                          <span>{dept.name}</span>
                          <b>{dept.count}</b>
                          <progress
                            value={dept.count}
                            max={Math.max(1, data.people)}
                            aria-label={dept.name}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <Empty
                      title="No departments yet"
                      detail="Departments will appear as employees are assigned."
                    />
                  )}
                </Panel>
                {data.payroll && (
                  <Panel
                    title="Payroll snapshot"
                    detail="Illustrative net pay"
                    action={<ActionLink to={path('payroll')}>Payroll</ActionLink>}
                  >
                    <div className="pay-snapshot">
                      <strong>{money(data.payroll.netPaise)}</strong>
                      <span>{formatPeriod(data.payroll.period)}</span>
                      <Status value={data.payroll.status} />
                    </div>
                  </Panel>
                )}
                <Panel title="Quick actions">
                  <div className="quick-actions">
                    {[
                      ['Review leave requests', 'leave/requests'],
                      ['Open attendance log', 'attendance/daily'],
                      ['Manage shifts', 'shifts'],
                    ].map(([label, to]) => (
                      <Link key={to} to={path(to)}>
                        {label}
                        <ChevronRight size={17} />
                      </Link>
                    ))}
                  </div>
                </Panel>
              </div>
            </div>
          )
        }}
      </QueryState>
    </>
  )
}
