import { useState } from 'react'
import { Download, Plus, Search } from 'lucide-react'
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
} from '@tanstack/react-table'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Editor, type Field, type FormValues } from '../../components/Editor'
import {
  ActionLink,
  Empty,
  Feedback,
  Modal,
  PageHeading,
  Pager,
  Panel,
  Person,
  QueryState,
  Status,
  Table,
  Tabs,
} from '../../components/ui'
import { useMember, workspacePath } from '../../layouts/Shell'
import { ApiError, messageFor } from '../../services/api-client'
import { demoEnabled } from '../../services/mode'
import type { Employee, Resource } from '../../services/contracts'
import { useEmployee, useInviteEmployee, useResource, useResourceWrite } from '../../services/queries'
import { downloadCsv } from '../../utils/export'
import { currentWorkDate, formatDate, formatTime, money } from '../../utils/format'
import { can } from '../../utils/permissions'
import { InvitationFeedback } from './InvitationFeedback'

function EmployeeTable({
  data,
  departments,
  orgId,
  allowExport,
}: {
  data: Employee[]
  departments: Map<string, string>
  orgId: string
  allowExport: boolean
}) {
  const [selection, setSelection] = useState<RowSelectionState>({})
  const columns: ColumnDef<Employee>[] = [
    ...(allowExport
      ? [
          {
            id: 'select',
            header: 'Select',
            cell: ({
              row,
            }: {
              row: {
                original: Employee
                getIsSelected: () => boolean
                getToggleSelectedHandler: () => (event: unknown) => void
              }
            }) => (
              <input
                type="checkbox"
                checked={row.getIsSelected()}
                onChange={row.getToggleSelectedHandler()}
                aria-label={'Select ' + row.original.name}
              />
            ),
          },
        ]
      : []),
    {
      accessorKey: 'name',
      header: 'Employee',
      cell: ({ row }) => (
        <Link to={'/workspace/' + orgId + '/employees/' + row.original.id}>
          <Person name={row.original.name} detail={row.original.email} />
        </Link>
      ),
    },
    { accessorKey: 'code', header: 'Employee ID', cell: ({ row }) => <code>{row.original.code}</code> },
    {
      accessorKey: 'departmentId',
      header: 'Department',
      cell: ({ row }) => departments.get(row.original.departmentId) ?? 'Unassigned',
    },
    { accessorKey: 'designation', header: 'Designation' },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => <Status value={row.original.status} />,
    },
    {
      id: 'profile',
      header: '',
      cell: ({ row }) => (
        <ActionLink to={'/workspace/' + orgId + '/employees/' + row.original.id}>View</ActionLink>
      ),
    },
  ]
  // The table adapter owns selection only. Filtering, sorting and pagination are API parameters.
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (row) => row.id,
    state: { rowSelection: selection },
    onRowSelectionChange: setSelection,
  })
  const selected = table.getSelectedRowModel().rows.map((row) => row.original)
  function exportCsv() {
    downloadCsv('tavernum-employees.csv', [
      ['Employee ID', 'Name', 'Department', 'Designation', 'Status'],
      ...(selected.length ? selected : data).map((employee) => [
        employee.code,
        employee.name,
        departments.get(employee.departmentId) ?? 'Unassigned',
        employee.designation,
        employee.status,
      ]),
    ])
  }
  return (
    <>
      {allowExport && data.length > 0 && (
        <div className="table-actions">
          <button type="button" className="app-button secondary small" onClick={exportCsv}>
            <Download size={15} />
            {selected.length ? 'Export selected (' + selected.length + ')' : 'Export this page'}
          </button>
        </div>
      )}
      {data.length ? (
        <Table
          label="Employee directory"
          columns={table.getVisibleLeafColumns().map(({ columnDef }) => String(columnDef.header))}
        >
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
              ))}
            </tr>
          ))}
        </Table>
      ) : (
        <Empty title="No employees found" detail="Try a different search or status filter." />
      )}
    </>
  )
}

function EmployeeDirectory({ mode }: { mode: string }) {
  const member = useMember()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [department, setDepartment] = useState('')
  const [sort, setSort] = useState<'name' | '-name'>('name')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 8
  const orgId = member.organizationId
  const employees = useResource(orgId, 'employees', {
    q,
    department,
    sort,
    status: mode === 'archived' ? 'Archived' : mode === 'invitations' ? 'Invited' : status,
    page,
    pageSize,
  })
  const departments = useResource(orgId, 'departments')
  const to = (suffix = '') => workspacePath(member, 'employees' + suffix)
  const canWrite = can(member.role, 'employees:write')
  return (
    <>
      <PageHeading
        title="Employees"
        description="Find employee records, manage team members and review invitations."
        actions={
          canWrite && (
            <Link className="app-button" to={to('/new')}>
              <Plus size={17} />
              Add employee
            </Link>
          )
        }
      />
      <Tabs
        label="Employee views"
        items={[
          { to: to(), label: 'Directory', active: !mode },
          { to: to('/invitations'), label: 'Invitations', active: mode === 'invitations' },
          { to: to('/archived'), label: 'Archived', active: mode === 'archived' },
        ]}
      />
      <Panel
        title={
          mode === 'archived'
            ? 'Archived employees'
            : mode === 'invitations'
              ? 'Pending invitations'
              : 'Employee directory'
        }
        detail={employees.data ? employees.data.total + ' matching records' : undefined}
      >
        <div className="filter-bar">
          <label className="app-search">
            <Search size={17} />
            <input
              aria-label="Search employees"
              type="search"
              placeholder="Search employees…"
              value={q}
              onChange={(event) => {
                setPage(1)
                setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })
              }}
            />
          </label>
          <label>
            Department
            <select
              value={department}
              onChange={(event) => {
                setPage(1)
                setDepartment(event.target.value)
              }}
            >
              <option value="">All departments</option>
              {departments.data?.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {!mode && (
            <label>
              Status
              <select
                value={status}
                onChange={(event) => {
                  setPage(1)
                  setStatus(event.target.value)
                }}
              >
                <option value="">All statuses</option>
                {['Active', 'Invited', 'Archived'].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            Sort
            <select
              value={sort}
              onChange={(event) => {
                setPage(1)
                setSort(event.target.value as 'name' | '-name')
              }}
            >
              <option value="name">Name A–Z</option>
              <option value="-name">Name Z–A</option>
            </select>
          </label>
        </div>
        <QueryState query={employees}>
          {(data) => (
            <>
              <EmployeeTable
                key={[q, page, mode, department, sort, status].join('|')}
                orgId={orgId}
                data={data.items}
                departments={new Map(departments.data?.items.map((item) => [item.id, item.name]))}
                allowExport={canWrite}
              />
              <Pager page={page} pageSize={pageSize} total={data.total} change={setPage} />
            </>
          )}
        </QueryState>
      </Panel>
    </>
  )
}

function EmployeeEditor({ employee }: { employee?: Employee }) {
  const member = useMember()
  const navigate = useNavigate()
  const departments = useResource(member.organizationId, 'departments')
  const mutation = useResourceWrite(member.organizationId, 'employees')
  if (!can(member.role, 'employees:write'))
    return <Feedback error>Only a workspace owner can change employee records.</Feedback>
  return (
    <>
      <PageHeading
        title={employee ? 'Edit employee' : 'Add employee'}
        description={
          employee
            ? 'Update employment and contact details.'
            : 'Tavernum assigns an employee ID when you save this record.'
        }
        actions={
          <Link className="app-button secondary" to={workspacePath(member, 'employees')}>
            Back to employees
          </Link>
        }
      />
      <Panel className="app-form-panel" title="Employee details">
        <QueryState query={departments}>
          {({ items }) => {
            const fields: Field[] = [
              { name: 'name', label: 'Full name' },
              ...(!employee?.hasAccount
                ? [{ name: 'email', label: 'Work email', type: 'email' as const }]
                : []),
              ...(employee ? [{ name: 'code', label: 'Employee ID' }] : []),
              { name: 'designation', label: 'Designation' },
              {
                name: 'departmentId',
                label: 'Department',
                options: items.map((dept) => ({ value: dept.id, label: dept.name })),
              },
              { name: 'joined', label: 'Start date', type: 'date' },
              ...(demoEnabled
                ? [
                    {
                      name: 'status',
                      label: 'Employment status',
                      options: (employee?.status === 'Archived'
                        ? ['Archived']
                        : ['Active', 'Invited']
                      ).map((value) => ({ value, label: value })),
                    },
                  ]
                : []),
            ]
            const initial: FormValues = employee
              ? {
                  name: employee.name,
                  email: employee.email,
                  code: employee.code,
                  designation: employee.designation,
                  departmentId: employee.departmentId,
                  joined: employee.joined,
                  status: employee.status,
                }
              : { joined: currentWorkDate(), status: 'Active' }
            const submit = (values: FormValues) =>
              mutation.mutate(
                {
                  id: employee?.id,
                  body: {
                    ...values,
                    status: (values.status ?? (employee ? undefined : 'Active')) as
                      | Employee['status']
                      | undefined,
                  },
                },
                { onSuccess: (result) => navigate(workspacePath(member, 'employees/' + result.id)) },
              )
            return items.length ? (
              <Editor
                fields={fields}
                initial={initial}
                submit={submit}
                action={employee ? 'Save changes' : 'Create employee'}
                pending={mutation.isPending}
                error={mutation.error ? messageFor(mutation.error) : undefined}
              />
            ) : (
              <Empty
                title="Create a department first"
                detail="Employee records need a department."
                action={
                  <Link className="app-button" to={workspacePath(member, 'departments/new')}>
                    Add department
                  </Link>
                }
              />
            )
          }}
        </QueryState>
      </Panel>
    </>
  )
}

function EmployeeInvitationPanel({ employee }: { employee: Employee }) {
  const member = useMember()
  const mutation = useInviteEmployee(member.organizationId, employee.id)

  return (
    <Panel title="Workspace access">
      {employee.hasAccount ? (
        <p>This employee can sign in using {employee.email}.</p>
      ) : (
        <>
          <p>
            Invite {employee.email} to sign in to their employee workspace. A new invitation replaces any
            previous link.
          </p>
          <button
            type="button"
            className="app-button secondary"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending
              ? 'Sending…'
              : employee.status === 'Invited'
                ? 'Send new invitation'
                : 'Send invitation'}
          </button>
          {mutation.error && <Feedback error>{messageFor(mutation.error)}</Feedback>}
          {mutation.isSuccess && mutation.data.expiresAt === employee.invitationExpiresAt && (
            <InvitationFeedback
              key={mutation.data.expiresAt}
              result={mutation.data}
              email={employee.email}
            />
          )}
        </>
      )}
    </Panel>
  )
}

function EmployeeRecords({
  id,
  type,
}: {
  id: string
  type: 'attendance' | 'shifts' | 'leave' | 'payslips'
}) {
  const { organizationId } = useMember()
  const query = useResource(organizationId, type)
  return (
    <QueryState query={query}>
      {(data) => {
        const records = data.items.filter((row) => row.employeeId === id)
        return records.length ? (
          <Table columns={['Date or period', 'Record', 'Status']} label="Employee records">
            {records
              .slice()
              .reverse()
              .slice(0, 20)
              .map((row) => (
                <tr key={row.id}>
                  <td>
                    {'date' in row
                      ? formatDate(row.date)
                      : 'from' in row
                        ? formatDate(row.from)
                        : row.period}
                  </td>
                  <td>
                    {'title' in row
                      ? row.title
                      : 'type' in row
                        ? row.type
                        : 'grossPaise' in row
                          ? money(row.grossPaise - row.deductionPaise)
                          : formatTime(row.checkIn)}
                  </td>
                  <td>
                    <Status value={row.status} />
                  </td>
                </tr>
              ))}
          </Table>
        ) : (
          <Empty
            title="No records for this employee"
            detail="Relevant records will appear when available."
          />
        )
      }}
    </QueryState>
  )
}

function EmployeeProfile({ employee, section }: { employee: Employee; section: string }) {
  const member = useMember()
  const mutation = useResourceWrite(member.organizationId, 'employees')
  const [confirm, setConfirm] = useState(false)
  const canEdit = can(member.role, 'employees:write')
  const to = (tab = '') => workspacePath(member, 'employees/' + employee.id + (tab ? '/' + tab : ''))
  const screens = [
    'Overview',
    'Personal',
    'Employment',
    ...(demoEnabled
      ? ['Attendance', 'Shifts', 'Leave', ...(can(member.role, 'payroll') ? ['Payroll'] : [])]
      : []),
    'Activity',
  ]
  const recordType: Partial<Record<string, Resource>> = {
    attendance: 'attendance',
    shifts: 'shifts',
    leave: 'leave',
    payroll: 'payslips',
  }
  const type = recordType[section] as 'attendance' | 'shifts' | 'leave' | 'payslips' | undefined
  return (
    <>
      <PageHeading
        title={employee.name}
        description={
          <>
            {employee.designation} · <code>{employee.code}</code>
          </>
        }
        actions={
          canEdit && (
            <>
              <Link className="app-button secondary" to={to('edit')}>
                Edit employee
              </Link>
              <button
                type="button"
                className="app-button secondary"
                onClick={() => {
                  mutation.reset()
                  setConfirm(true)
                }}
              >
                {employee.status === 'Archived' ? 'Restore employee' : 'Archive employee'}
              </button>
            </>
          )
        }
      />
      <Tabs
        label="Employee profile sections"
        items={screens.map((label) => ({
          label,
          to: to(label === 'Overview' ? '' : label.toLowerCase()),
          active: section === label.toLowerCase(),
        }))}
      />
      <Panel title={screens.find((label) => label.toLowerCase() === section) ?? 'Employee profile'}>
        {!screens.some((label) => label.toLowerCase() === section) ? (
          <Feedback error>This profile section is unavailable for your role.</Feedback>
        ) : type ? (
          <EmployeeRecords id={employee.id} type={type} />
        ) : section === 'activity' ? (
          <div className="dashboard-list">
            <div>
              <strong>Employment record created</strong>
              <span>{formatDate(employee.joined)}</span>
            </div>
          </div>
        ) : (
          <dl className="app-facts">
            <div>
              <dt>Name</dt>
              <dd>{employee.name}</dd>
            </div>
            <div>
              <dt>Work email</dt>
              <dd>{employee.email}</dd>
            </div>
            <div>
              <dt>Designation</dt>
              <dd>{employee.designation}</dd>
            </div>
            <div>
              <dt>Start date</dt>
              <dd>{formatDate(employee.joined)}</dd>
            </div>
            <div>
              <dt>Employment status</dt>
              <dd>
                <Status value={employee.status} />
              </dd>
            </div>
          </dl>
        )}
      </Panel>
      {!demoEnabled && canEdit && employee.status !== 'Archived' && section === 'overview' && (
        <EmployeeInvitationPanel key={`${employee.id}:${employee.email}`} employee={employee} />
      )}
      <Modal
        open={confirm}
        close={() => {
          if (!mutation.isPending) setConfirm(false)
        }}
        title={employee.status === 'Archived' ? 'Restore employee' : 'Archive employee'}
        description="The employment record and its history remain available."
      >
        {mutation.error && <Feedback error>{messageFor(mutation.error)}</Feedback>}
        <div className="app-form-actions">
          <button
            type="button"
            className="app-button"
            disabled={mutation.isPending}
            onClick={() =>
              mutation.mutate(
                {
                  id: employee.id,
                  body: { status: employee.status === 'Archived' ? 'Active' : 'Archived' },
                },
                { onSuccess: () => setConfirm(false) },
              )
            }
          >
            {mutation.isPending ? 'Saving…' : 'Confirm change'}
          </button>
        </div>
      </Modal>
    </>
  )
}

function EmployeeRecord({ id, section }: { id: string; section: string }) {
  const member = useMember()
  const query = useEmployee(member.organizationId, id)
  if (query.error instanceof ApiError && query.error.status === 404)
    return (
      <Empty
        title="Employee not found"
        detail="The record may be outside your assigned team."
        action={
          <Link className="app-button secondary" to={workspacePath(member, 'employees')}>
            Back to employees
          </Link>
        }
      />
    )
  return (
    <QueryState query={query}>
      {(employee) =>
        section === 'edit' ? (
          <EmployeeEditor employee={employee} />
        ) : (
          <EmployeeProfile employee={employee} section={section} />
        )
      }
    </QueryState>
  )
}

export default function Employees() {
  const [mode = '', section = 'overview'] = (useParams()['*'] ?? '').split('/')
  if (mode === 'new') return <EmployeeEditor />
  if (mode && !['archived', 'invitations'].includes(mode))
    return <EmployeeRecord key={mode} id={mode} section={section} />
  return <EmployeeDirectory key={mode} mode={mode} />
}
