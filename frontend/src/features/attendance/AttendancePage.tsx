import { useState } from 'react'
import { Download, Plus } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { DecisionTable } from '../../components/DecisionTable'
import { Editor, type Field } from '../../components/Editor'
import {
  Empty,
  Modal,
  PageHeading,
  Panel,
  Person,
  QueryState,
  Status,
  Table,
  Tabs,
} from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { messageFor } from '../../services/api-client'
import { demoEnabled } from '../../services/mode'
import { attendanceStatuses, type Attendance } from '../../services/contracts'
import { useOrganization, useResource, useResourceWrite } from '../../services/queries'
import { downloadCsv } from '../../utils/export'
import {
  currentWorkDate,
  formatDate,
  formatTime,
  localClock,
  localTimestamp,
  workingTime,
} from '../../utils/format'

export default function AttendancePage() {
  const member = useMember()
  const org = member.organizationId
  const section = useParams()['*'] || 'daily'
  const [chosenDate, setDate] = useState('')
  const [chosenMonth, setMonth] = useState('')
  const [department, setDepartment] = useState('')
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState<Attendance | 'new' | null>(null)
  const people = useResource(org, 'employees', { status: 'Active' }, { enabled: demoEnabled })
  const depts = useResource(org, 'departments')
  const organization = useOrganization(org)
  const timezone = organization.data?.timezone ?? 'Asia/Kolkata'
  const today = currentWorkDate(timezone)
  const date = chosenDate || today
  const month = chosenMonth || today.slice(0, 7)
  const query = useResource(
    org,
    'attendance',
    section === 'daily'
      ? { date, department, ...(demoEnabled ? {} : { status }) }
      : demoEnabled
        ? { department, status }
        : { month, department },
    {
      enabled: section === 'daily' || section === 'monthly' || (demoEnabled && section === 'reports'),
      refetchInterval: !demoEnabled && section === 'daily' ? 30_000 : false,
    },
  )
  const corrections = useResource(
    org,
    'corrections',
    {},
    { enabled: demoEnabled && section === 'corrections' },
  )
  const mutation = useResourceWrite(org, 'attendance')
  const names = new Map(people.data?.items.map((person) => [person.id, person.name]))
  const employeeName = (row: Attendance) =>
    row.employeeName ?? names.get(row.employeeId) ?? 'Team member'
  const path = (suffix: string) => workspacePath(member, 'attendance/' + suffix)
  const titles: Record<string, string> = {
    daily: 'Daily log',
    monthly: 'Monthly calendar',
    ...(demoEnabled ? { corrections: 'Corrections', policies: 'Policies', reports: 'Reports' } : {}),
  }
  const fields: Field[] = [
    {
      name: 'employeeId',
      label: 'Employee',
      options: (people.data?.items ?? []).map((person) => ({ value: person.id, label: person.name })),
    },
    { name: 'date', label: 'Work date', type: 'date' },
    { name: 'checkIn', label: 'Check-in', type: 'time', optional: true },
    { name: 'checkOut', label: 'Check-out', type: 'time', optional: true },
    { name: 'breakMinutes', label: 'Break minutes', type: 'number', optional: true },
    {
      name: 'status',
      label: 'Status',
      options: attendanceStatuses.map((value) => ({ value, label: value })),
    },
  ]
  const row = editing === 'new' ? null : editing
  return (
    <>
      <PageHeading
        title="Attendance"
        description={
          (demoEnabled
            ? 'Review check-ins, working hours and correction requests.'
            : 'Review employee check-ins, check-outs and working hours.') +
          ' Times use ' +
          timezone +
          '.'
        }
        actions={
          demoEnabled &&
          section === 'daily' && (
            <button
              className="app-button"
              type="button"
              onClick={() => {
                mutation.reset()
                setEditing('new')
              }}
            >
              <Plus size={17} />
              Add attendance
            </button>
          )
        }
      />
      <Tabs
        label="Attendance views"
        items={Object.entries(titles).map(([key, label]) => ({
          to: path(key),
          label,
          active: section === key,
        }))}
      />
      {!Object.hasOwn(titles, section) ? (
        <Empty title="Attendance view not found" detail="Choose an attendance view above." />
      ) : section === 'corrections' ? (
        <Panel title="Attendance corrections">
          <QueryState query={corrections}>
            {(data) => (
              <DecisionTable rows={data.items} names={names} resource="corrections" orgId={org} />
            )}
          </QueryState>
        </Panel>
      ) : section === 'policies' ? (
        <Panel title="Attendance policy">
          <QueryState query={organization}>
            {(data) => (
              <div className="app-copy">
                <p>{data.attendancePolicy}</p>
                {member.role === 'owner' && (
                  <Link className="app-link" to={workspacePath(member, 'settings/attendance')}>
                    Edit attendance policy
                  </Link>
                )}
              </div>
            )}
          </QueryState>
        </Panel>
      ) : (
        <Panel title={titles[section as keyof typeof titles]}>
          <div className="filter-bar">
            {section === 'daily' ? (
              <label>
                Work date
                <input
                  type="date"
                  value={date}
                  onChange={(event) => {
                    if (event.target.value) setDate(event.target.value)
                  }}
                />
              </label>
            ) : (
              <label>
                Month
                <input
                  type="month"
                  value={month}
                  onChange={(event) => {
                    if (event.target.value) setMonth(event.target.value)
                  }}
                />
              </label>
            )}
            <label>
              Department
              <select
                aria-label="Department"
                value={department}
                onChange={(event) => setDepartment(event.target.value)}
              >
                <option value="">All departments</option>
                {depts.data?.items.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </label>
            {(demoEnabled || section === 'daily') && (
              <label>
                Status
                <select
                  aria-label="Status"
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                >
                  <option value="">All statuses</option>
                  {(demoEnabled ? attendanceStatuses : ['Present', 'Not Recorded']).map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <QueryState query={query}>
            {({ items }) => {
              const records =
                section === 'daily' ? items : items.filter((item) => item.date.startsWith(month))
              const complete =
                demoEnabled && section === 'daily' && people.data
                  ? [
                      ...records,
                      ...people.data.items
                        .filter(
                          (person) =>
                            (!department || person.departmentId === department) &&
                            !records.some((item) => item.employeeId === person.id),
                        )
                        .map((person) => ({
                          id: '',
                          employeeId: person.id,
                          date,
                          checkIn: '',
                          checkOut: '',
                          breakMinutes: 0,
                          status: 'Not Recorded' as const,
                        })),
                    ]
                  : records
              const entries = status ? complete.filter((item) => item.status === status) : complete
              if (section === 'monthly') {
                const [year, period] = month.split('-').map(Number)
                const dayCount = new Date(Date.UTC(year, period, 0)).getUTCDate()
                const offset = (new Date(month + '-01T00:00:00Z').getUTCDay() + 6) % 7
                return (
                  <div className="attendance-calendar" aria-label="Monthly attendance calendar">
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => (
                      <strong key={day}>{day}</strong>
                    ))}
                    {Array.from({ length: offset }, (_, index) => (
                      <span key={'blank-' + index} />
                    ))}
                    {Array.from({ length: dayCount }, (_, index) => {
                      const day = month + '-' + String(index + 1).padStart(2, '0')
                      const count = records.filter(
                        (item) =>
                          item.date === day && ['Present', 'Late', 'Half Day'].includes(item.status),
                      ).length
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => setDate(day)}
                          className={date === day ? 'selected-day' : ''}
                          aria-pressed={date === day}
                        >
                          <b>{index + 1}</b>
                          <span>{count ? count + ' present' : '—'}</span>
                        </button>
                      )
                    })}
                    <div className="calendar-selected">
                      <strong>{formatDate(date)}</strong>
                      <span>
                        {
                          records.filter((item) => item.date === date && item.status !== 'Not Recorded')
                            .length
                        }{' '}
                        recorded entries
                      </span>
                    </div>
                  </div>
                )
              }
              return (
                <>
                  {member.role === 'owner' && entries.length > 0 && (
                    <div className="table-actions">
                      <button
                        className="app-button secondary small"
                        type="button"
                        onClick={() =>
                          downloadCsv('tavernum-attendance.csv', [
                            ['Employee', 'Work date', 'Check-in', 'Check-out', 'Status'],
                            ...entries.map((item) => [
                              employeeName(item),
                              item.date,
                              formatTime(item.checkIn, timezone),
                              formatTime(item.checkOut, timezone),
                              item.status,
                            ]),
                          ])
                        }
                      >
                        <Download size={16} />
                        Export CSV
                      </button>
                    </div>
                  )}
                  {entries.length ? (
                    <Table
                      label="Attendance records"
                      columns={[
                        'Employee',
                        'Date',
                        'Check-in',
                        'Check-out',
                        'Break',
                        'Working time',
                        'Status',
                        ...(demoEnabled ? [''] : []),
                      ]}
                    >
                      {entries.map((item) => (
                        <tr key={item.id || item.employeeId}>
                          <td>
                            <Person name={employeeName(item)} />
                          </td>
                          <td>{formatDate(item.date)}</td>
                          <td>{formatTime(item.checkIn, timezone)}</td>
                          <td>{formatTime(item.checkOut, timezone)}</td>
                          <td>{item.breakMinutes ? item.breakMinutes + ' min' : '—'}</td>
                          <td>{workingTime(item.checkIn, item.checkOut, item.breakMinutes)}</td>
                          <td>
                            <Status value={item.status} />
                          </td>
                          {demoEnabled && (
                            <td>
                              {section === 'daily' && (
                                <button
                                  className="app-button secondary small"
                                  type="button"
                                  onClick={() => {
                                    mutation.reset()
                                    setEditing(item)
                                  }}
                                >
                                  Edit
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </Table>
                  ) : (
                    <Empty
                      title="No attendance records"
                      detail="Choose a different period or adjust the filters."
                    />
                  )}
                </>
              )
            }}
          </QueryState>
        </Panel>
      )}
      {editing && (
        <Modal
          open
          title={row?.id ? 'Edit attendance' : 'Add attendance'}
          description={'Record times in ' + timezone + '.'}
          close={() => {
            if (!mutation.isPending) setEditing(null)
          }}
        >
          <Editor
            fields={fields}
            initial={{
              employeeId: row?.employeeId ?? '',
              date: row?.date ?? date,
              checkIn: localClock(row?.checkIn ?? '', timezone),
              checkOut: localClock(row?.checkOut ?? '', timezone),
              breakMinutes: String(row?.breakMinutes ?? 0),
              status: row?.status ?? 'Present',
            }}
            validate={(value) =>
              value.breakMinutes &&
              (!Number.isInteger(Number(value.breakMinutes)) || Number(value.breakMinutes) < 0)
                ? 'Enter whole, non-negative break minutes.'
                : value.checkOut && (!value.checkIn || value.checkOut <= value.checkIn)
                  ? 'Check-out must follow check-in.'
                  : undefined
            }
            submit={(values) =>
              mutation.mutate(
                {
                  id: row?.id || undefined,
                  body: {
                    employeeId: values.employeeId,
                    date: values.date,
                    checkIn: localTimestamp(values.date, values.checkIn, timezone),
                    checkOut: localTimestamp(values.date, values.checkOut, timezone),
                    breakMinutes: Number(values.breakMinutes || 0),
                    status: values.status as Attendance['status'],
                  },
                },
                {
                  onSuccess: () => {
                    setDate(values.date)
                    setEditing(null)
                  },
                },
              )
            }
            pending={mutation.isPending}
            error={mutation.error ? messageFor(mutation.error) : undefined}
          />
        </Modal>
      )}
    </>
  )
}
