import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Editor } from '../../components/Editor'
import {
  Empty,
  Feedback,
  PageHeading,
  Panel,
  QueryState,
  Status,
  Table,
  Tabs,
} from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { api, messageFor } from '../../services/api-client'
import {
  tenantKey,
  tenantPath,
  useAccountAction,
  useOrganization,
  useResource,
  useSession,
} from '../../services/queries'
import type { Organization } from '../../services/contracts'
import { downloadCsv } from '../../utils/export'
import { addDays, currentWorkDate, formatDate, workingTime } from '../../utils/format'
import { AttendanceTrend } from './DashboardPage'

export function Reports() {
  const member = useMember()
  const id = member.organizationId
  const view = useParams()['*'] || 'attendance'
  const [from, setFrom] = useState(() => addDays(currentWorkDate(), -6))
  const [to, setTo] = useState(currentWorkDate)
  const [department, setDepartment] = useState('')
  const departments = useResource(id, 'departments')
  const attendance = useResource(id, 'attendance', { department })
  const employees = useResource(id, 'employees', { department })
  const records = attendance.data?.items.filter((item) => item.date >= from && item.date <= to) ?? []
  const tabs = [
    ['attendance', 'Attendance'],
    ['hours', 'Working hours'],
    ['workforce', 'Workforce'],
  ]
  const rows = [...new Set(records.map((item) => item.date))].sort().map((day) => ({
    label: formatDate(day, { day: 'numeric', month: 'short' }),
    present: records.filter(
      (item) => item.date === day && ['Present', 'Late', 'Half Day'].includes(item.status),
    ).length,
    scheduled: employees.data?.items.filter((item) => item.status === 'Active').length ?? 0,
  }))
  const names = new Map(employees.data?.items.map((person) => [person.id, person.name]))
  return (
    <>
      <PageHeading
        title="Workforce reports"
        description="Explore attendance, recorded hours and team composition."
      />
      <Tabs
        label="Report views"
        items={tabs.map(([value, label]) => ({
          label,
          to: workspacePath(member, 'reports/' + value),
          active: view === value,
        }))}
      />
      <Panel title={tabs.find(([value]) => value === view)?.[1] ?? 'Report unavailable'}>
        {tabs.some(([key]) => key === view) ? (
          <>
            <div className="filter-bar">
              {view !== 'workforce' && (
                <>
                  <label>
                    Start date
                    <input
                      type="date"
                      value={from}
                      onChange={(event) => {
                        if (event.target.value) setFrom(event.target.value)
                      }}
                    />
                  </label>
                  <label>
                    End date
                    <input
                      type="date"
                      value={to}
                      onChange={(event) => {
                        if (event.target.value) setTo(event.target.value)
                      }}
                    />
                  </label>
                </>
              )}
              <label>
                Department
                <select value={department} onChange={(event) => setDepartment(event.target.value)}>
                  <option value="">All departments</option>
                  {departments.data?.items.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {from > to && view !== 'workforce' ? (
              <Feedback error>End date must be on or after the start date.</Feedback>
            ) : view === 'workforce' ? (
              <QueryState query={employees}>
                {(data) => (
                  <Table
                    label="Workforce breakdown"
                    columns={['Department', 'Active', 'Invited', 'Archived']}
                  >
                    {(departments.data?.items ?? [])
                      .filter((item) => !department || item.id === department)
                      .map((item) => {
                        const staff = data.items.filter((person) => person.departmentId === item.id)
                        return (
                          <tr key={item.id}>
                            <td>{item.name}</td>
                            {['Active', 'Invited', 'Archived'].map((status) => (
                              <td key={status}>
                                {staff.filter((person) => person.status === status).length}
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                  </Table>
                )}
              </QueryState>
            ) : (
              <QueryState query={attendance}>
                {() =>
                  records.length ? (
                    <>
                      {view === 'attendance' && <AttendanceTrend rows={rows} />}
                      {member.role === 'owner' && (
                        <div className="table-actions">
                          <button
                            type="button"
                            className="app-button small secondary"
                            onClick={() =>
                              downloadCsv('tavernum-workforce-report.csv', [
                                ['Employee', 'Date', 'Status', 'Recorded hours'],
                                ...records.map((item) => [
                                  names.get(item.employeeId) ?? '',
                                  item.date,
                                  item.status,
                                  workingTime(item.checkIn, item.checkOut, item.breakMinutes),
                                ]),
                              ])
                            }
                          >
                            <Download size={15} />
                            Export CSV
                          </button>
                        </div>
                      )}
                      <Table
                        label="Report records"
                        columns={['Employee', 'Date', 'Status', 'Working time']}
                      >
                        {records
                          .slice()
                          .reverse()
                          .map((item) => (
                            <tr key={item.id}>
                              <td>{names.get(item.employeeId) ?? 'Team member'}</td>
                              <td>{formatDate(item.date)}</td>
                              <td>
                                <Status value={item.status} />
                              </td>
                              <td>{workingTime(item.checkIn, item.checkOut, item.breakMinutes)}</td>
                            </tr>
                          ))}
                      </Table>
                    </>
                  ) : (
                    <Empty title="No report records" detail="Try another date range or department." />
                  )
                }
              </QueryState>
            )}
          </>
        ) : (
          <Empty title="This report is not available" detail="Choose an available report above." />
        )}
      </Panel>
    </>
  )
}

export function Settings() {
  const member = useMember()
  const organization = useOrganization(member.organizationId)
  const session = useSession()
  const section = useParams()['*'] || 'profile'
  const client = useQueryClient()
  const profile = useAccountAction('/auth/profile')
  const write = useMutation({
    mutationFn: (body: Partial<Organization>) =>
      api<Organization>(tenantPath(member.organizationId), { method: 'PATCH', body }),
    onSuccess: (org) => {
      void client.invalidateQueries({ queryKey: tenantKey(org.id) })
      void client.invalidateQueries({ queryKey: ['session'] })
    },
  })
  const tabs = [
    ['profile', 'Profile'],
    ...(member.role === 'owner'
      ? [
          ['organization', 'Organization'],
          ['work-policies', 'Work policies'],
          ['attendance', 'Attendance'],
          ['leave', 'Leave'],
        ]
      : []),
  ]
  const editable = member.role === 'owner'
  return (
    <>
      <PageHeading title="Settings" description="Manage your profile and workspace defaults." />
      <Tabs
        label="Settings sections"
        items={tabs.map(([value, label]) => ({
          label,
          to: workspacePath(member, 'settings/' + value),
          active: section === value,
        }))}
      />
      {section === 'profile' ? (
        <Panel title="My profile" className="app-form-panel">
          <p className="standalone-field">Work email: {session.data?.email}</p>
          <Editor
            key={session.data?.name}
            fields={[{ name: 'name', label: 'Display name' }]}
            initial={{ name: session.data?.name ?? '' }}
            pending={profile.isPending}
            error={profile.error ? messageFor(profile.error) : undefined}
            submit={(body) => profile.mutate(body)}
          />
          {profile.isSuccess && <Feedback>Profile saved.</Feedback>}
        </Panel>
      ) : editable && tabs.some(([value]) => value === section) ? (
        <Panel title={tabs.find(([value]) => value === section)?.[1]} className="app-form-panel">
          <QueryState query={organization}>
            {(data) => {
              const settings =
                section === 'attendance'
                  ? [{ name: 'attendancePolicy', label: 'Attendance policy', type: 'textarea' as const }]
                  : section === 'leave'
                    ? [{ name: 'leavePolicy', label: 'Leave policy', type: 'textarea' as const }]
                    : section === 'organization'
                      ? [
                          { name: 'name', label: 'Organization name' },
                          { name: 'industry', label: 'Industry' },
                          { name: 'city', label: 'Primary city' },
                        ]
                      : [
                          {
                            name: 'timezone',
                            label: 'Timezone',
                            options: ['Asia/Kolkata', 'Asia/Dubai', 'UTC'].map((value) => ({
                              value,
                              label: value,
                            })),
                          },
                          {
                            name: 'days',
                            label: 'Working days',
                            options: [
                              { value: 'Mon,Tue,Wed,Thu,Fri', label: 'Monday–Friday' },
                              { value: 'Mon,Tue,Wed,Thu,Fri,Sat', label: 'Monday–Saturday' },
                              { value: 'Mon,Tue,Wed,Thu,Fri,Sat,Sun', label: 'Every day' },
                            ],
                          },
                          { name: 'start', label: 'Default start', type: 'time' as const },
                          { name: 'end', label: 'Default end', type: 'time' as const },
                        ]
              return (
                <Editor
                  key={section}
                  fields={settings}
                  initial={{ ...data, workingDays: '', days: data.workingDays.join(',') }}
                  pending={write.isPending}
                  error={write.error ? messageFor(write.error) : undefined}
                  validate={(values) =>
                    values.start && values.end && values.end <= values.start
                      ? 'End time must be after start time.'
                      : undefined
                  }
                  submit={(values) => {
                    const { days, ...fields } = values
                    write.mutate({ ...fields, ...(days ? { workingDays: days.split(',') } : {}) })
                  }}
                />
              )
            }}
          </QueryState>
          {write.isSuccess && <Feedback>Workspace settings saved.</Feedback>}
        </Panel>
      ) : (
        <Empty
          title="This setting is unavailable"
          detail="Choose an available setting or ask your workspace owner about access."
        />
      )}
    </>
  )
}

export function Help() {
  const member = useMember()
  return (
    <>
      <PageHeading title="Workspace help" description="Find the tools for common workforce workflows." />
      <Panel title="Getting started">
        <div className="quick-actions">
          <Link to={workspacePath(member, 'employees')}>Find an employee</Link>
          <Link to={workspacePath(member, 'attendance')}>Review attendance</Link>
          <Link to={workspacePath(member, 'shifts')}>Schedule your team</Link>
          <Link to={workspacePath(member, 'leave/requests')}>Review time-off requests</Link>
        </div>
      </Panel>
      {import.meta.env.DEV && import.meta.env.VITE_ENABLE_MOCKS === 'true' && (
        <Feedback>
          The local demo uses fictional data. Reloading the browser resets the demo session and changes.
        </Feedback>
      )}
    </>
  )
}
