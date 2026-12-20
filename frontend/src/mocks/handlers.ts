import { delay, http, HttpResponse } from 'msw'
import { apiUrl } from '../services/api-client'
import type {
  Attendance,
  Decision,
  Leave,
  Membership,
  Onboarding,
  Resource,
  ResourceMap,
  Session,
  Shift,
  Summary,
  TenantData,
} from '../services/contracts'
import { addDays, demoDate, uniqueId } from '../utils/format'
import { accounts, makeTenant } from './fixtures'

const tenants: Record<string, TenantData> = {
  juniper: makeTenant('juniper', 'Juniper Studio'),
  saffron: makeTenant('saffron', 'Saffron Works', 5),
}
const users = structuredClone(accounts)
const noticeRead = new Map<string, boolean>()
let session: Session | null = null
const ok = <T extends object>(value: T) => HttpResponse.json(value)
const fail = (status: number, message: string) => HttpResponse.json({ message }, { status })
const unauthorized = () => fail(401, 'Sign in to continue.')
const forbidden = () => fail(403, 'You do not have access to this workspace or action.')
const missing = () => fail(404, 'This record could not be found.')
const route = (path: string) => apiUrl(path)

function nextEmployeeCode(data: TenantData) {
  const codes = new Set(data.employees.map((employee) => employee.code))
  for (let sequence = 1; ; sequence++) {
    const code = 'EMP-' + String(sequence).padStart(3, '0')
    if (!codes.has(code)) return code
  }
}

function notify(data: TenantData, employeeId: string, title: string, detail: string) {
  data.notifications.unshift({
    id: uniqueId('notice'),
    employeeId,
    title,
    detail,
    date: demoDate,
    read: false,
  })
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function leaveDays(data: TenantData, from: string, to: string) {
  const start = new Date(from + 'T00:00:00Z')
  const end = new Date(to + 'T00:00:00Z')
  const span = (end.getTime() - start.getTime()) / 86_400_000 + 1
  if (!Number.isInteger(span) || span < 1) return 0
  const workingDays = new Set(data.organization.workingDays)
  const remainder = Array.from(
    { length: span % 7 },
    (_, offset) => weekdays[(start.getUTCDay() + offset) % 7],
  )
  const holidays = new Set(
    data.holidays
      .filter(
        (holiday) =>
          holiday.date >= from &&
          holiday.date <= to &&
          workingDays.has(weekdays[new Date(holiday.date + 'T00:00:00Z').getUTCDay()]),
      )
      .map((holiday) => holiday.date),
  )
  return Math.max(
    0,
    Math.floor(span / 7) * workingDays.size +
      remainder.filter((day) => workingDays.has(day)).length -
      holidays.size,
  )
}

function authorize(id: string) {
  if (!session) return unauthorized()
  const member = session.memberships.find((item) => item.organizationId === id)
  if (!member) return forbidden()
  const data = tenants[id]
  return data ? { member, data } : missing()
}

const employeeResources: Resource[] = [
  'attendance',
  'corrections',
  'shifts',
  'leave',
  'balances',
  'payslips',
  'notifications',
  'holidays',
]
const resources: Resource[] = [
  'employees',
  'departments',
  'attendance',
  'corrections',
  'shifts',
  'templates',
  'leave',
  'balances',
  'holidays',
  'payroll',
  'payslips',
  'notifications',
]
function isResource(value: string): value is Resource {
  return resources.includes(value as Resource)
}

function visibleEmployee(member: Membership, id: string, data: TenantData) {
  return (
    member.role === 'owner' ||
    (member.role === 'employee'
      ? id === member.employeeId
      : data.employees.some((person) => person.id === id && person.departmentId === member.departmentId))
  )
}

function visible<K extends Resource>(
  resource: K,
  member: Membership,
  data: TenantData,
): ResourceMap[K][] {
  if (member.role === 'employee' && !employeeResources.includes(resource)) return []
  if (member.role === 'manager' && ['payroll', 'payslips'].includes(resource)) return []
  return data[resource]
    .filter((row) => {
      if ('employeeId' in row && row.employeeId && !visibleEmployee(member, row.employeeId, data))
        return false
      if (resource === 'employees') return visibleEmployee(member, row.id, data)
      if (resource === 'shifts' && member.role === 'employee' && 'status' in row)
        return row.status === 'Published'
      if (resource === 'payslips' && member.role === 'employee' && 'status' in row)
        return row.status === 'Available'
      return true
    })
    .map((row) =>
      resource === 'notifications' && 'read' in row
        ? {
            ...row,
            read:
              noticeRead.get(member.organizationId + ':' + session?.email + ':' + row.id) ?? row.read,
          }
        : row,
    ) as ResourceMap[K][]
}

function completion(input: Onboarding, member: Membership, data: TenantData) {
  Object.assign(data.organization, {
    name: input.name,
    industry: input.industry,
    city: input.city,
    timezone: input.timezone,
    workingDays: input.workingDays,
    start: input.start,
    end: input.end,
  })
  data.departments.push({
    id: 'team',
    name: input.department,
    manager: session?.name ?? '',
    description: 'Created during workspace setup.',
  })
  if (input.holiday)
    data.holidays.push({ id: uniqueId('holiday'), title: 'Company holiday', date: input.holiday })
  if (input.inviteEmail)
    data.employees.push({
      id: uniqueId('emp'),
      code: nextEmployeeCode(data),
      name: input.inviteEmail.split('@')[0],
      email: input.inviteEmail,
      departmentId: 'team',
      designation: 'Team member',
      status: 'Invited',
      joined: demoDate,
    })
  member.onboarded = true
  member.organization = input.name
}

function createSummary(data: TenantData, member: Membership): Summary {
  const people = visible('employees', member, data).filter((row) => row.status === 'Active')
  const entries = visible('attendance', member, data)
  const current = entries.filter((row) => row.date === demoDate)
  const shiftList = visible('shifts', member, data).filter(
    (row) => row.date === demoDate && row.status === 'Published',
  )
  const payroll = data.payroll.at(-1)
  const present = (list: Attendance[]) =>
    list.filter((row) => ['Present', 'Late', 'Half Day'].includes(row.status)).length
  return {
    date: demoDate,
    people: people.length,
    current: {
      present: present(current),
      absent: current.filter((row) => row.status === 'Absent').length,
      leave: current.filter((row) => row.status === 'On Leave').length,
      unrecorded: people.filter(
        (person) =>
          !current.some((row) => row.employeeId === person.id && row.status !== 'Not Recorded'),
      ).length,
    },
    week: Array.from({ length: 7 }, (_, index) => {
      const date = addDays(demoDate, index - 6)
      const label = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(
        new Date(date + 'T00:00:00Z'),
      )
      return {
        label,
        present: present(entries.filter((row) => row.date === date)),
        scheduled: people.length,
      }
    }),
    shifts: shiftList.slice(0, 5).map((row) => ({
      id: row.id,
      employee: people.find((person) => person.id === row.employeeId)?.name ?? 'Team member',
      title: row.title,
      time: row.start + ' – ' + row.end,
    })),
    approvals:
      visible('leave', member, data).filter((row) => row.status === 'Pending').length +
      visible('corrections', member, data).filter((row) => row.status === 'Pending').length,
    departments: data.departments
      .map((dept) => ({
        name: dept.name,
        count: people.filter((person) => person.departmentId === dept.id).length,
      }))
      .filter((dept) => dept.count > 0),
    holidays: data.holidays,
    activity: visible('notifications', member, data).slice(0, 3),
    ...(member.role === 'owner' && payroll
      ? {
          payroll: {
            period: payroll.period,
            netPaise: payroll.grossPaise - payroll.deductionPaise,
            status: payroll.status,
          },
        }
      : {}),
  }
}

function allowedWrite(resource: Resource, member: Membership, existing: boolean) {
  if (resource === 'notifications') return existing
  if (member.role === 'owner') return !['balances', 'payslips'].includes(resource)
  if (member.role === 'manager')
    return ['attendance', 'corrections', 'leave', 'shifts', 'templates'].includes(resource)
  return !existing && ['leave', 'corrections'].includes(resource)
}

function validateWrite(
  resource: Resource,
  body: Record<string, unknown>,
  data: TenantData,
  member: Membership,
  id?: string,
) {
  const row = data[resource].find((item) => item.id === id)
  if (id && !visible(resource, member, data).some((item) => item.id === id)) return missing()
  if (
    'employeeId' in body &&
    (typeof body.employeeId !== 'string' ||
      !visibleEmployee(member, body.employeeId, data) ||
      !data.employees.some((item) => item.id === body.employeeId))
  )
    return forbidden()
  if (
    resource === 'employees' &&
    typeof body.email === 'string' &&
    data.employees.some(
      (item) => item.id !== id && item.email.toLowerCase() === String(body.email).toLowerCase(),
    )
  )
    return fail(409, 'An employee already uses this email address.')
  if (resource === 'shifts') {
    const next = { ...row, ...body } as Shift
    if (next.start >= next.end) return fail(422, 'End time must be after start time.')
    if (
      data.shifts.some(
        (item) =>
          item.id !== id &&
          item.employeeId === next.employeeId &&
          item.date === next.date &&
          next.start < item.end &&
          next.end > item.start,
      )
    )
      return fail(409, 'This assignment overlaps another shift for the same employee.')
  }
  if (resource === 'attendance') {
    const next = { ...row, ...body } as Attendance
    if (next.checkOut && (!next.checkIn || Date.parse(next.checkOut) <= Date.parse(next.checkIn)))
      return fail(422, 'Check-out must follow check-in.')
    if (
      data.attendance.some(
        (item) => item.id !== id && item.employeeId === next.employeeId && item.date === next.date,
      )
    )
      return fail(409, 'An attendance entry already exists for this employee on that date.')
  }
  if (resource === 'leave' || resource === 'corrections') {
    if (!id) body.status = 'Pending'
    if (resource === 'leave' && !id) {
      const next = body as unknown as Leave
      if (next.to < next.from) return fail(422, 'The last day must be on or after the first day.')
      if (
        data.leave.some(
          (item) =>
            item.employeeId === next.employeeId &&
            ['Pending', 'Approved'].includes(item.status) &&
            next.from <= item.to &&
            next.to >= item.from,
        )
      )
        return fail(409, 'This employee already has a leave request overlapping those dates.')
    }
    if (id && body.status && ['Approved', 'Rejected'].includes(String(body.status))) {
      if ((row as { status?: Decision } | undefined)?.status !== 'Pending')
        return fail(409, 'This request has already been reviewed.')
      if (typeof body.response !== 'string' || !body.response.trim())
        return fail(422, 'Enter a reason for the decision.')
    }
  }
  if (resource === 'payroll') {
    const run = data.payroll.find((item) => item.id === id)
    if (!id && data.payroll.some((item) => item.period === body.period))
      return fail(409, 'A payroll run already exists for this period.')
    if (
      body.status === 'Approved' &&
      (!run?.reviewed || !run.attendanceReviewed || (run.exceptions && !run.exceptionNote))
    )
      return fail(422, 'Review attendance, earnings and exceptions before approval.')
    if (body.status === 'Payslips generated' && run?.status !== 'Approved')
      return fail(409, 'Approve the draft before generating sample payslips.')
  }
  return null
}

export const handlers = [
  http.get(route('/auth/session'), async () => {
    await delay(100)
    return session ? ok(session) : unauthorized()
  }),
  http.post(route('/auth/login'), async ({ request }) => {
    await delay(250)
    const { email, password } = (await request.json()) as { email: string; password: string }
    const account = users[email?.toLowerCase()]
    if (!account || password !== 'Demo12345!')
      return fail(401, 'Use a listed demo email with the demo password.')
    session = account
    return ok({ session })
  }),
  http.post(route('/auth/logout'), () => {
    session = null
    return new HttpResponse(null, { status: 204 })
  }),
  http.post(route('/auth/register'), async ({ request }) => {
    await delay(250)
    const { name, email, business, industry } = (await request.json()) as Record<string, string>
    if (users[email.toLowerCase()]) return fail(409, 'This email is already registered in the demo.')
    const id = uniqueId('workspace')
    const data = makeTenant(id, business, 0)
    data.organization.industry = industry
    data.departments = []
    data.shifts = []
    data.templates = []
    data.leave = []
    data.corrections = []
    data.payroll = []
    data.notifications = []
    data.holidays = []
    tenants[id] = data
    session = {
      name,
      email,
      platformAdmin: false,
      memberships: [
        {
          organizationId: id,
          organization: business,
          role: 'owner',
          employeeId: 'owner',
          onboarded: false,
        },
      ],
    }
    users[email.toLowerCase()] = session
    return ok({ session })
  }),
  http.post(route('/auth/profile'), async ({ request }) => {
    if (!session) return unauthorized()
    const input = (await request.json()) as { name?: string }
    if (!input.name?.trim()) return fail(422, 'Enter a display name.')
    session.name = input.name.trim()
    return ok({ session })
  }),
  http.post(route('/auth/:action'), async ({ params, request }) => {
    await delay(180)
    const input = (await request.json()) as { token?: string }
    if (params.action === 'forgot-password')
      return ok({ message: 'Reset request previewed. The demo does not send an email.' })
    if (!['reset-password', 'verify-email', 'invite'].includes(String(params.action))) return missing()
    if (input.token !== 'demo-token')
      return fail(410, 'This link is invalid or expired. Request a new link to continue.')
    return ok({ message: 'This demo link was verified.' })
  }),
  http.post(route('/organizations/:org/onboarding'), async ({ params, request }) => {
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    if (access.member.role !== 'owner') return forbidden()
    if (access.member.onboarded) return fail(409, 'Workspace setup is already complete.')
    completion((await request.json()) as Onboarding, access.member, access.data)
    return ok({ session })
  }),
  http.get(route('/admin/overview'), () => {
    if (!session) return unauthorized()
    if (!session.platformAdmin) return forbidden()
    return ok({
      organizations: Object.values(tenants).map(({ organization, employees }) => ({
        id: organization.id,
        name: organization.name,
        city: organization.city,
        employees: employees.length,
      })),
      accounts: Object.values(users).map((user) => ({
        name: user.name,
        email: user.email,
        role: user.platformAdmin
          ? 'Platform administrator'
          : (user.memberships[0]?.role ?? 'Unassigned'),
      })),
      systems: [
        { name: 'Demo API', status: 'Simulated' },
        { name: 'Production services', status: 'Unavailable' },
      ],
    })
  }),
  http.get(route('/organizations/:org'), ({ params }) => {
    const access = authorize(String(params.org))
    return access instanceof HttpResponse ? access : ok(access.data.organization)
  }),
  http.patch(route('/organizations/:org'), async ({ params, request }) => {
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    if (access.member.role !== 'owner') return forbidden()
    const changes = (await request.json()) as Partial<TenantData['organization']>
    Object.assign(access.data.organization, changes, { id: String(params.org) })
    if (changes.name)
      for (const user of Object.values(users)) {
        const member = user.memberships.find((item) => item.organizationId === params.org)
        if (member) member.organization = changes.name
      }
    return ok(access.data.organization)
  }),
  http.get(route('/organizations/:org/summary'), async ({ params }) => {
    await delay(220)
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    return access.member.role === 'employee'
      ? forbidden()
      : ok(createSummary(access.data, access.member))
  }),
  http.get(route('/organizations/:org/attendance/today'), ({ params }) => {
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    const { member, data } = access
    if (member.role !== 'employee') return forbidden()
    const entry = data.attendance.find(
      (item) => item.date === demoDate && item.employeeId === member.employeeId,
    )
    return ok({ date: demoDate, timezone: data.organization.timezone, entry: entry ?? null })
  }),
  http.post(route('/organizations/:org/attendance/check'), async ({ params, request }) => {
    await delay(250)
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    const { member, data } = access
    if (member.role !== 'employee') return forbidden()
    const { action } = (await request.json()) as { action: 'in' | 'out' }
    let entry = data.attendance.find(
      (item) => item.date === demoDate && item.employeeId === member.employeeId,
    )
    if (action === 'in') {
      if (entry?.checkIn) return fail(409, 'You are already checked in for this workday.')
      if (!entry) {
        entry = {
          id: uniqueId('attendance'),
          date: demoDate,
          employeeId: member.employeeId,
          checkIn: '',
          checkOut: '',
          breakMinutes: 0,
          status: 'Not Recorded',
        }
        data.attendance.push(entry)
      }
      entry.checkIn = demoDate + 'T09:02:00+05:30'
      entry.status = 'Present'
    } else if (action === 'out') {
      if (!entry?.checkIn || entry.checkOut) return fail(409, 'There is no open check-in to close.')
      entry.checkOut = demoDate + 'T17:30:00+05:30'
    } else return fail(422, 'Choose check-in or check-out.')
    return ok(entry)
  }),
  http.get(route('/organizations/:org/employees/:employeeId'), ({ params }) => {
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    const employee = visible('employees', access.member, access.data).find(
      (item) => item.id === params.employeeId,
    )
    return employee ? ok(employee) : missing()
  }),
  http.get(route('/organizations/:org/:resource'), async ({ params, request }) => {
    await delay(135)
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    const key = String(params.resource)
    if (!isResource(key)) return missing()
    const { member, data } = access
    if (
      (member.role === 'employee' && !employeeResources.includes(key)) ||
      (member.role === 'manager' && ['payroll', 'payslips'].includes(key))
    )
      return forbidden()
    const paramsList = new URL(request.url).searchParams
    const q = paramsList.get('q')?.toLowerCase().trim()
    const status = paramsList.get('status')
    const department = paramsList.get('department')
    const date = paramsList.get('date')
    const sort = paramsList.get('sort')
    const page = Math.max(1, Number(paramsList.get('page')) || 1)
    const size = Math.min(100, Math.max(1, Number(paramsList.get('pageSize')) || 100))
    const filtered = visible(key, member, data).filter(
      (row) =>
        (!status || ('status' in row && row.status === status)) &&
        (!date || ('date' in row && row.date === date)) &&
        (!department ||
          ('departmentId' in row && row.departmentId === department) ||
          ('employeeId' in row &&
            data.employees.find((person) => person.id === row.employeeId)?.departmentId ===
              department)) &&
        (!q ||
          Object.values(row).some(
            (value) => typeof value === 'string' && value.toLowerCase().includes(q),
          )),
    )
    if (sort)
      filtered.sort(
        (a, b) =>
          ('name' in a && 'name' in b ? a.name.localeCompare(b.name) : a.id.localeCompare(b.id)) *
          (sort === '-name' ? -1 : 1),
      )
    return ok({ items: filtered.slice((page - 1) * size, page * size), total: filtered.length })
  }),
  http.all(route('/organizations/:org/:resource/:id?'), async ({ params, request }) => {
    await delay(200)
    if (!['POST', 'PATCH'].includes(request.method)) return missing()
    const access = authorize(String(params.org))
    if (access instanceof HttpResponse) return access
    const key = String(params.resource)
    if (!isResource(key)) return missing()
    const id = typeof params.id === 'string' ? params.id : undefined
    if (!allowedWrite(key, access.member, Boolean(id))) return forbidden()
    const input = (await request.json()) as Record<string, unknown>
    const problem = validateWrite(key, input, access.data, access.member, id)
    if (problem) return problem
    const records = access.data[key] as (ResourceMap[Resource] & Record<string, unknown>)[]
    let record = records.find((item) => item.id === id)
    const previousStatus = record?.status
    if (record && key === 'notifications') {
      const read = Boolean(input.read)
      noticeRead.set(access.member.organizationId + ':' + session?.email + ':' + record.id, read)
      return ok({ ...record, read })
    }
    if (record) Object.assign(record, input, { id })
    else {
      if (key === 'employees' && !input.code) input.code = nextEmployeeCode(access.data)
      const staff = access.data.employees.filter((item) => item.status === 'Active').length
      const defaults =
        key === 'payroll'
          ? {
              status: 'Draft',
              grossPaise: staff * 4200000,
              deductionPaise: staff * 241000,
              exceptions: 0,
              reviewed: false,
              attendanceReviewed: false,
            }
          : {}
      record = { ...input, ...defaults, id: uniqueId(key) } as (typeof records)[number]
      records.push(record)
    }
    if (previousStatus !== record.status && typeof record.employeeId === 'string') {
      if (key === 'shifts' && record.status === 'Published') {
        notify(
          access.data,
          record.employeeId,
          'Shift assignment published',
          String(record.title) + ' · ' + String(record.date),
        )
      }
      if (
        (key === 'leave' || key === 'corrections') &&
        ['Approved', 'Rejected'].includes(String(record.status))
      ) {
        const title = key === 'leave' ? 'Leave request ' : 'Attendance correction '
        notify(
          access.data,
          record.employeeId,
          title + String(record.status).toLowerCase(),
          'Open your workspace to review the decision.',
        )
        if (key === 'leave' && record.status === 'Approved') {
          const balance = access.data.balances.find(
            (item) => item.employeeId === record?.employeeId && item.type === record.type,
          )
          if (balance) balance.used += leaveDays(access.data, String(record.from), String(record.to))
        }
      }
    }
    if (key === 'payroll' && record.status === 'Payslips generated') {
      const staff = access.data.employees.filter((item) => item.status === 'Active')
      const share = (paise: number, index: number) =>
        Math.floor(paise / staff.length) + (index < paise % staff.length ? 1 : 0)
      for (const [index, person] of staff.entries()) {
        if (
          access.data.payslips.some(
            (item) => item.period === record?.period && item.employeeId === person.id,
          )
        )
          continue
        access.data.payslips.push({
          id: uniqueId('slip'),
          employeeId: person.id,
          period: String(record.period),
          grossPaise: share(Number(record.grossPaise), index),
          deductionPaise: share(Number(record.deductionPaise), index),
          status: 'Available',
        })
        notify(
          access.data,
          person.id,
          'Demo payslip available',
          'Open Payslips to review the statement for ' + String(record.period) + '.',
        )
      }
    }
    return ok(record)
  }),
]
