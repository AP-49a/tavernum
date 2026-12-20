import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Bell, CalendarDays, ClipboardCheck, Clock3, Download, LogIn, LogOut } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Editor } from '../../components/Editor'
import {
  Empty,
  Feedback,
  FileName,
  PageHeading,
  Pager,
  Panel,
  QueryState,
  Status,
  Table,
} from '../../components/ui'
import { employeePath, useMember } from '../../layouts/Shell'
import { api, messageFor } from '../../services/api-client'
import { demoEnabled } from '../../services/mode'
import { leaveTypes, type Attendance, type LeaveType } from '../../services/contracts'
import {
  tenantKey,
  tenantPath,
  useEmployee,
  useResource,
  useResourceWrite,
  useSession,
  useTodayAttendance,
} from '../../services/queries'
import { downloadCsv } from '../../utils/export'
import {
  currentWorkDate,
  formatDate,
  formatPeriod,
  formatTime,
  money,
  workingTime,
} from '../../utils/format'

export function Notifications() {
  const { organizationId } = useMember()
  const notices = useResource(organizationId, 'notifications')
  const write = useResourceWrite(organizationId, 'notifications')
  return (
    <>
      <PageHeading
        title="Notifications"
        description="Updates about schedules, requests and workspace activity."
      />
      <Panel title="Activity inbox">
        {write.error && <Feedback error>{messageFor(write.error)}</Feedback>}
        <QueryState query={notices}>
          {(data) =>
            data.items.length ? (
              <div className="notifications-list">
                {data.items.map((item) => (
                  <article key={item.id} className={item.read ? '' : 'unread'}>
                    <span className="metric-icon mint">
                      <Bell size={17} />
                    </span>
                    <div>
                      <h3>{item.title}</h3>
                      <p>{item.detail}</p>
                      {item.dueDate && (
                        <small className="due-date">Due {formatDate(item.dueDate)}</small>
                      )}
                      <small>{formatDate(item.date)}</small>
                    </div>
                    <button
                      type="button"
                      className="app-button secondary small"
                      disabled={write.isPending}
                      onClick={() => write.mutate({ id: item.id, body: { read: !item.read } })}
                    >
                      {item.read ? 'Mark unread' : 'Mark read'}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <Empty title="You’re all caught up" detail="New workspace updates will appear here." />
            )
          }
        </QueryState>
      </Panel>
    </>
  )
}

function PersonalAttendance({ home = false }: { home?: boolean }) {
  const member = useMember()
  const id = member.organizationId
  const today = useTodayAttendance(id)
  const client = useQueryClient()
  const check = useMutation({
    mutationFn: (body: { action: 'in' } | { action: 'out'; attendanceId: string }) =>
      api<Attendance>(tenantPath(id) + '/attendance/check', { method: 'POST', body }),
    onSettled: () => client.invalidateQueries({ queryKey: [...tenantKey(id), 'attendance'] }),
  })
  return (
    <Panel
      title={home ? 'Your workday' : 'Today’s attendance'}
      detail={today.data && formatDate(today.data.entry?.date ?? today.data.date)}
    >
      <QueryState query={today}>
        {({ entry, timezone }) => (
          <div className="employee-day">
            <div>
              <Status
                value={
                  entry?.checkOut
                    ? 'Completed'
                    : entry?.checkIn
                      ? 'Checked in'
                      : (entry?.status ?? 'Not Recorded')
                }
              />
              <dl className="app-facts">
                <div>
                  <dt>Check-in</dt>
                  <dd>{formatTime(entry?.checkIn ?? '', timezone)}</dd>
                </div>
                <div>
                  <dt>Check-out</dt>
                  <dd>{formatTime(entry?.checkOut ?? '', timezone)}</dd>
                </div>
                <div>
                  <dt>Working time</dt>
                  <dd>
                    {workingTime(entry?.checkIn ?? '', entry?.checkOut ?? '', entry?.breakMinutes ?? 0)}
                  </dd>
                </div>
              </dl>
            </div>
            {!entry?.checkOut && (
              <button
                className="app-button"
                type="button"
                disabled={check.isPending}
                onClick={() =>
                  check.mutate(
                    entry?.checkIn ? { action: 'out', attendanceId: entry.id } : { action: 'in' },
                  )
                }
              >
                {entry?.checkIn ? <LogOut size={17} /> : <LogIn size={17} />}
                {check.isPending ? 'Recording…' : entry?.checkIn ? 'Check out' : 'Check in'}
              </button>
            )}
            {check.error && <Feedback error>{messageFor(check.error)}</Feedback>}
            {check.isSuccess && (
              <Feedback>{check.data.checkOut ? 'Check-out recorded.' : 'Check-in recorded.'}</Feedback>
            )}
          </div>
        )}
      </QueryState>
    </Panel>
  )
}

function AttendanceHistory() {
  const { organizationId, employeeId } = useMember()
  const [page, setPage] = useState(1)
  const today = useTodayAttendance(organizationId)
  const records = useResource(organizationId, 'attendance', demoEnabled ? {} : { page })
  const timezone = today.data?.timezone ?? 'Asia/Kolkata'
  const corrections = useResource(organizationId, 'corrections', {}, { enabled: demoEnabled })
  const write = useResourceWrite(organizationId, 'corrections')
  return (
    <>
      <Panel title="Attendance history">
        <QueryState query={records}>
          {(data) =>
            data.items.length ? (
              <>
                <Table
                  label="My attendance history"
                  columns={['Date', 'Check-in', 'Check-out', 'Hours', 'Status']}
                >
                  {(demoEnabled ? data.items.slice().reverse() : data.items).map((item) => (
                    <tr key={item.id}>
                      <td>{formatDate(item.date)}</td>
                      <td>{formatTime(item.checkIn, timezone)}</td>
                      <td>{formatTime(item.checkOut, timezone)}</td>
                      <td>{workingTime(item.checkIn, item.checkOut, item.breakMinutes)}</td>
                      <td>
                        <Status value={item.status} />
                      </td>
                    </tr>
                  ))}
                </Table>
                {!demoEnabled && data.total > 30 && (
                  <Pager page={page} pageSize={30} total={data.total} change={setPage} />
                )}
              </>
            ) : (
              <Empty title="No attendance history" detail="Your recorded workdays will appear here." />
            )
          }
        </QueryState>
      </Panel>
      {demoEnabled && (
        <Panel title="Request an attendance correction" className="app-form-panel">
          <Editor
            fields={[
              { name: 'date', label: 'Work date', type: 'date' },
              { name: 'reason', label: 'Correction reason', type: 'textarea' },
            ]}
            initial={{ date: currentWorkDate(timezone) }}
            action="Request correction"
            pending={write.isPending}
            error={write.error ? messageFor(write.error) : undefined}
            submit={(values) => write.mutate({ body: { ...values, employeeId, status: 'Pending' } })}
          />
          {write.isSuccess && <Feedback>Correction request submitted for review.</Feedback>}
          <QueryState query={corrections}>
            {(data) => (
              <div className="dashboard-list">
                {data.items.map((item) => (
                  <div key={item.id}>
                    <div>
                      <strong>{formatDate(item.date)}</strong>
                      <small>{item.reason}</small>
                    </div>
                    <Status value={item.status} />
                  </div>
                ))}
              </div>
            )}
          </QueryState>
        </Panel>
      )}
    </>
  )
}

function PersonalShifts({ preview = false }: { preview?: boolean }) {
  const member = useMember()
  const [page, setPage] = useState(1)
  const query = useResource(member.organizationId, 'shifts', demoEnabled ? {} : { page }, {
    refetchInterval: demoEnabled ? false : 30_000,
  })
  return (
    <Panel
      title="Upcoming shifts"
      action={
        preview && (
          <Link className="app-link" to={employeePath(member, 'shifts')}>
            My shifts
          </Link>
        )
      }
    >
      <QueryState query={query}>
        {(data) => {
          const items = demoEnabled
            ? data.items
                .filter((item) => item.date >= currentWorkDate())
                .sort((a, b) => a.date.localeCompare(b.date))
            : preview
              ? data.items.slice(0, 4)
              : data.items
          return items.length ? (
            <>
              <div className="dashboard-list">
                {items.map((item) => (
                  <div key={item.id}>
                    <CalendarDays size={17} />
                    <div>
                      <strong>{item.title}</strong>
                      <small>
                        {formatDate(item.date, { weekday: 'long', month: 'short', day: 'numeric' })}
                      </small>
                    </div>
                    <span>
                      {item.start}–{item.end}
                    </span>
                  </div>
                ))}
              </div>
              {!demoEnabled && !preview && data.total > 30 && (
                <Pager page={page} pageSize={30} total={data.total} change={setPage} />
              )}
            </>
          ) : (
            <Empty title="No upcoming shifts" detail="Published assignments will appear here." />
          )
        }}
      </QueryState>
    </Panel>
  )
}

function LeaveApplication() {
  const member = useMember()
  const navigate = useNavigate()
  const write = useResourceWrite(member.organizationId, 'leave')
  return (
    <Panel title="Apply for leave" className="app-form-panel">
      <Editor
        fields={[
          {
            name: 'type',
            label: 'Leave type',
            options: leaveTypes.map((value) => ({ value, label: value })),
          },
          { name: 'from', label: 'First day', type: 'date' },
          { name: 'to', label: 'Last day', type: 'date' },
          { name: 'reason', label: 'Reason for leave', type: 'textarea' },
        ]}
        action="Submit leave request"
        pending={write.isPending}
        error={write.error ? messageFor(write.error) : undefined}
        validate={(values) =>
          values.from && values.to && values.to < values.from
            ? 'The last day must be on or after the first day.'
            : undefined
        }
        submit={(values) =>
          write.mutate(
            {
              body: {
                ...values,
                type: values.type as LeaveType,
                employeeId: member.employeeId,
                status: 'Pending',
              },
            },
            { onSuccess: () => navigate(employeePath(member, 'leave')) },
          )
        }
      />
    </Panel>
  )
}

function PersonalLeave({ summary = false }: { summary?: boolean }) {
  const { organizationId } = useMember()
  const balances = useResource(organizationId, 'balances')
  const requests = useResource(organizationId, 'leave')
  return (
    <>
      <Panel title="Leave balances">
        <QueryState query={balances}>
          {(data) =>
            data.items.length ? (
              <div className="employee-balances">
                {data.items.map((item) => (
                  <div key={item.id}>
                    <span>{item.type}</span>
                    <strong>{item.allocated - item.used}</strong>
                    <small>days available</small>
                  </div>
                ))}
              </div>
            ) : (
              <Empty title="No leave balances" detail="Your balances will appear when available." />
            )
          }
        </QueryState>
      </Panel>
      {!summary && (
        <Panel title="My leave requests">
          <QueryState query={requests}>
            {(data) =>
              data.items.length ? (
                <Table label="My leave requests" columns={['Type', 'Dates', 'Reason', 'Status']}>
                  {data.items
                    .slice()
                    .reverse()
                    .map((item) => (
                      <tr key={item.id}>
                        <td>{item.type}</td>
                        <td>
                          {formatDate(item.from)}
                          {item.to !== item.from ? ' – ' + formatDate(item.to) : ''}
                        </td>
                        <td>
                          {item.reason}
                          {item.response && <small className="cell-note">{item.response}</small>}
                        </td>
                        <td>
                          <Status value={item.status} />
                        </td>
                      </tr>
                    ))}
                </Table>
              ) : (
                <Empty title="No leave requests" detail="Your submitted requests will appear here." />
              )
            }
          </QueryState>
        </Panel>
      )}
    </>
  )
}

function PersonalPay({ salary }: { salary: boolean }) {
  const member = useMember()
  const query = useResource(member.organizationId, 'payslips')
  return (
    <Panel
      title={salary ? 'Latest salary statement' : 'Available payslips'}
      detail="Illustrative amounts in Indian rupees."
    >
      <QueryState query={query}>
        {(data) => {
          const items = data.items.slice().sort((a, b) => b.period.localeCompare(a.period))
          const latest = items[0]
          return latest ? (
            salary ? (
              <>
                <dl className="app-facts payroll-facts">
                  <div>
                    <dt>Pay period</dt>
                    <dd>{formatPeriod(latest.period)}</dd>
                  </div>
                  <div>
                    <dt>Gross</dt>
                    <dd>{money(latest.grossPaise)}</dd>
                  </div>
                  <div>
                    <dt>Deductions</dt>
                    <dd>{money(latest.deductionPaise)}</dd>
                  </div>
                  <div>
                    <dt>Net pay</dt>
                    <dd>{money(latest.grossPaise - latest.deductionPaise)}</dd>
                  </div>
                </dl>
                <div className="table-actions">
                  <Link className="app-button secondary" to={employeePath(member, 'payslips')}>
                    View payslips
                  </Link>
                </div>
              </>
            ) : (
              <Table label="My payslips" columns={['Period', 'Net pay', '']}>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {formatPeriod(item.period)}
                      <FileName name={'demo-payslip-' + item.period + '.csv'} />
                    </td>
                    <td>{money(item.grossPaise - item.deductionPaise)}</td>
                    <td>
                      <button
                        type="button"
                        className="app-button secondary small"
                        onClick={() =>
                          downloadCsv('demo-payslip-' + item.period + '.csv', [
                            ['Illustrative statement', formatPeriod(item.period)],
                            ['Gross', money(item.grossPaise)],
                            ['Deductions', money(item.deductionPaise)],
                            ['Net pay', money(item.grossPaise - item.deductionPaise)],
                          ])
                        }
                      >
                        <Download size={15} />
                        Download
                      </button>
                    </td>
                  </tr>
                ))}
              </Table>
            )
          ) : (
            <Empty title="No payslip available" detail="Published statements will appear here." />
          )
        }}
      </QueryState>
    </Panel>
  )
}

function ConnectedEmployeePortal({ section }: { section: string }) {
  const member = useMember()
  const employee = useEmployee(member.organizationId, member.employeeId)
  if (section === 'shifts')
    return (
      <>
        <PageHeading title="My shifts" description={member.organization} />
        <PersonalShifts />
      </>
    )
  if (section === 'attendance' || section === 'attendance/history')
    return (
      <>
        <PageHeading
          title={section === 'attendance' ? 'Attendance' : 'Attendance history'}
          description={member.organization}
          actions={
            section === 'attendance' && (
              <Link className="app-button secondary" to={employeePath(member, 'attendance/history')}>
                Attendance history
              </Link>
            )
          }
        />
        {section === 'attendance' ? <PersonalAttendance /> : <AttendanceHistory />}
      </>
    )
  if (section !== 'dashboard' && section !== 'profile')
    return (
      <Empty
        title="This page is unavailable"
        action={
          <Link className="app-button" to={employeePath(member)}>
            Back to my workspace
          </Link>
        }
      />
    )
  return (
    <QueryState query={employee}>
      {(person) => (
        <>
          <PageHeading
            title={section === 'profile' ? 'My profile' : 'Welcome, ' + person.name.split(' ')[0]}
            description={member.organization}
          />
          {section === 'dashboard' && (
            <div className="employee-dashboard">
              <PersonalAttendance home />
              <PersonalShifts preview />
            </div>
          )}
          <Panel title="Employment details">
            <dl className="app-facts">
              <div>
                <dt>Full name</dt>
                <dd>{person.name}</dd>
              </div>
              <div>
                <dt>Employee ID</dt>
                <dd>
                  <code>{person.code}</code>
                </dd>
              </div>
              <div>
                <dt>Work email</dt>
                <dd>{person.email}</dd>
              </div>
              <div>
                <dt>Designation</dt>
                <dd>{person.designation}</dd>
              </div>
              <div>
                <dt>Start date</dt>
                <dd>{formatDate(person.joined)}</dd>
              </div>
            </dl>
          </Panel>
        </>
      )}
    </QueryState>
  )
}

export default function EmployeePortal() {
  const section = useParams()['*'] || 'dashboard'
  const member = useMember()
  const session = useSession()
  const path = (slug: string) => employeePath(member, slug)
  if (!demoEnabled) return <ConnectedEmployeePortal section={section} />
  if (section === 'notifications') return <Notifications />
  if (section === 'dashboard')
    return (
      <>
        <PageHeading
          title={'Welcome, ' + (session.data?.name.split(' ')[0] ?? 'team member')}
          description={member.organization + ' · ' + formatDate(currentWorkDate())}
        />
        <div className="employee-dashboard">
          <PersonalAttendance home />
          <PersonalShifts />
          <PersonalLeave summary />
          <Panel title="Quick links">
            <div className="quick-actions">
              <Link to={path('leave/apply')}>
                <ClipboardCheck size={17} />
                Request leave
              </Link>
              <Link to={path('attendance/history')}>
                <Clock3 size={17} />
                Attendance history
              </Link>
              <Link to={path('notifications')}>
                <Bell size={17} />
                Notifications
              </Link>
            </div>
          </Panel>
        </div>
      </>
    )
  const names: Record<string, string> = {
    attendance: 'Attendance',
    'attendance/history': 'Attendance history',
    shifts: 'My shifts',
    leave: 'My leave',
    'leave/apply': 'Request time off',
    salary: 'My salary',
    payslips: 'My payslips',
    profile: 'My profile',
    settings: 'Account settings',
  }
  return (
    <>
      <PageHeading
        title={names[section] ?? 'Page not found'}
        description={member.organization}
        actions={
          section === 'attendance' ? (
            <Link className="app-button secondary" to={path('attendance/history')}>
              Attendance history
            </Link>
          ) : section === 'leave' ? (
            <Link className="app-button" to={path('leave/apply')}>
              Apply for leave
            </Link>
          ) : undefined
        }
      />
      {section === 'attendance' ? (
        <PersonalAttendance />
      ) : section === 'attendance/history' ? (
        <AttendanceHistory />
      ) : section === 'shifts' ? (
        <PersonalShifts />
      ) : section === 'leave' ? (
        <PersonalLeave />
      ) : section === 'leave/apply' ? (
        <LeaveApplication />
      ) : section === 'salary' || section === 'payslips' ? (
        <PersonalPay salary={section === 'salary'} />
      ) : section === 'profile' || section === 'settings' ? (
        <Panel title="Account information">
          <dl className="app-facts">
            <div>
              <dt>Full name</dt>
              <dd>{session.data?.name}</dd>
            </div>
            <div>
              <dt>Work email</dt>
              <dd>{session.data?.email}</dd>
            </div>
            <div>
              <dt>Workspace</dt>
              <dd>{member.organization}</dd>
            </div>
          </dl>
          <div className="quick-actions">
            <Link to={path('salary')}>My salary</Link>
            <Link to={path('notifications')}>Notifications</Link>
            <Link to="/select-workspace">Switch workspace</Link>
          </div>
        </Panel>
      ) : (
        <Empty
          title="This page is unavailable"
          action={
            <Link className="app-button" to={path('dashboard')}>
              Back to my workspace
            </Link>
          }
        />
      )}
    </>
  )
}
