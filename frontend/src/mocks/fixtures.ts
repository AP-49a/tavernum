import type { AttendanceStatus, Employee, Membership, Session, TenantData } from '../services/contracts'
import { addDays, demoDate } from '../utils/format'

const staff = [
  ['Ananya Rao', 'Operations Director', 'ops'],
  ['Rohan Menon', 'Operations Manager', 'ops'],
  ['Priya Sharma', 'Team Associate', 'ops'],
  ['Arjun Patel', 'Store Lead', 'retail'],
  ['Meera Nair', 'Customer Experience Lead', 'retail'],
  ['Kabir Joshi', 'Team Associate', 'retail'],
  ['Isha Kapoor', 'People Coordinator', 'people'],
  ['Dev Shah', 'People Lead', 'people'],
  ['Diya Sen', 'Finance Lead', 'finance'],
  ['Nikhil Desai', 'Finance Associate', 'finance'],
  ['Aarav Mehta', 'Inventory Coordinator', 'ops'],
  ['Sana Khan', 'Customer Associate', 'retail'],
  ['Vikram Bhat', 'Floor Associate', 'retail'],
  ['Neha Iyer', 'People Associate', 'people'],
  ['Zoya Dutta', 'Finance Associate', 'finance'],
] as const

export function makeTenant(id: string, name: string, count = 15): TenantData {
  const prefix = id === 'juniper' ? 'jun' : 'saf'
  const employees: Employee[] = staff
    .slice(0, count)
    .map(([person, designation, departmentId], index) => ({
      id: 'emp-' + (index + 1),
      code: prefix.toUpperCase() + '-' + String(101 + index),
      name: person,
      designation,
      departmentId,
      email: person.toLowerCase().replace(' ', '.') + '@example.test',
      status: index === 13 ? 'Invited' : index === 14 ? 'Archived' : 'Active',
      joined: '2026-08-10',
    }))
  const active = employees.filter((employee) => employee.status === 'Active')
  return {
    organization: {
      id,
      name,
      industry: 'Retail & services',
      city: id === 'juniper' ? 'Bengaluru' : 'Mumbai',
      timezone: 'Asia/Kolkata',
      workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      start: '09:00',
      end: '17:30',
      leavePolicy: 'Casual, sick, earned and unpaid leave are reviewed by your manager.',
      attendancePolicy:
        'Check in at the start of the assigned shift. Corrections require manager review.',
    },
    employees,
    departments: [
      {
        id: 'ops',
        name: 'Operations',
        manager: 'Rohan Menon',
        description: 'Day-to-day business operations and floor coordination.',
      },
      {
        id: 'retail',
        name: 'Retail',
        manager: 'Arjun Patel',
        description: 'Store coverage and customer experience.',
      },
      {
        id: 'people',
        name: 'People',
        manager: 'Dev Shah',
        description: 'Employee records and team support.',
      },
      {
        id: 'finance',
        name: 'Finance',
        manager: 'Diya Sen',
        description: 'Payroll review and financial operations.',
      },
    ],
    attendance: Array.from({ length: 7 }, (_, index) => addDays(demoDate, index - 6)).flatMap(
      (date, day) =>
        active.map((employee, index) => {
          const status: AttendanceStatus =
            index === 6
              ? 'On Leave'
              : index === 4 && day % 2 === 0
                ? 'Absent'
                : (index === 2 || index === 10) && day === 6
                  ? 'Not Recorded'
                  : (index + day) % 5 === 0
                    ? 'Late'
                    : 'Present'
          const recorded = status === 'Present' || status === 'Late'
          return {
            id: date + '-' + employee.id,
            employeeId: employee.id,
            date,
            checkIn: recorded ? date + (status === 'Late' ? 'T09:19:00+05:30' : 'T08:55:00+05:30') : '',
            checkOut: recorded && day !== 6 ? date + 'T17:30:00+05:30' : '',
            breakMinutes: recorded && day !== 6 ? 30 : 0,
            status,
          }
        }),
    ),
    corrections: [
      {
        id: 'cor-1',
        employeeId: 'emp-3',
        date: '2026-12-11',
        reason: 'The checkout record missed the closing shift handover.',
        status: 'Pending',
      },
    ],
    shifts: active.slice(0, 8).flatMap((employee, index) =>
      [0, 1, 3, 4].map((offset) => ({
        id: 'shift-' + employee.id + '-' + offset,
        employeeId: employee.id,
        title: index % 3 === 0 ? 'Opening' : index % 3 === 1 ? 'Day shift' : 'Closing',
        date: addDays(demoDate, offset),
        start: index % 3 === 2 ? '13:30' : '09:00',
        end: index % 3 === 2 ? '21:30' : '17:30',
        status: 'Published' as const,
      })),
    ),
    templates: [
      { id: 'opening', title: 'Opening', start: '09:00', end: '17:30', color: 'sage' },
      { id: 'closing', title: 'Closing', start: '13:30', end: '21:30', color: 'gold' },
    ],
    leave: [
      {
        id: 'lv-101',
        employeeId: 'emp-3',
        type: 'Casual',
        from: '2026-12-18',
        to: '2026-12-18',
        reason: 'Family appointment',
        status: 'Pending',
      },
      {
        id: 'lv-102',
        employeeId: 'emp-5',
        type: 'Earned',
        from: '2026-12-21',
        to: '2026-12-22',
        reason: 'Planned travel',
        status: 'Pending',
      },
      {
        id: 'lv-103',
        employeeId: 'emp-7',
        type: 'Sick',
        from: demoDate,
        to: demoDate,
        reason: 'Medical leave',
        status: 'Approved',
      },
    ],
    balances: employees.flatMap(({ id: employeeId }) => [
      { id: employeeId + '-casual', employeeId, type: 'Casual' as const, allocated: 12, used: 4 },
      { id: employeeId + '-sick', employeeId, type: 'Sick' as const, allocated: 8, used: 2 },
      { id: employeeId + '-earned', employeeId, type: 'Earned' as const, allocated: 15, used: 5 },
    ]),
    holidays: [
      { id: 'hd-1', title: 'Christmas Day', date: '2026-12-25' },
      { id: 'hd-2', title: 'New Year’s Day', date: '2027-01-01' },
    ],
    payroll: [
      {
        id: 'run-nov',
        period: '2026-11',
        status: 'Payslips generated',
        grossPaise: 52100000,
        deductionPaise: 2410000,
        exceptions: 0,
        reviewed: true,
        attendanceReviewed: true,
      },
      {
        id: 'run-dec',
        period: '2026-12',
        status: 'Draft',
        grossPaise: 52800000,
        deductionPaise: 2460000,
        exceptions: 1,
        reviewed: false,
        attendanceReviewed: false,
      },
    ],
    payslips: employees.map(({ id: employeeId }, index) => ({
      id: 'slip-nov-' + employeeId,
      employeeId,
      period: '2026-11',
      grossPaise: 4200000 + index * 110000,
      deductionPaise: 241000,
      status: 'Available',
    })),
    notifications: [
      {
        id: 'nt-1',
        title: 'Weekly schedule published',
        detail: 'The schedule for 14–20 December is available.',
        date: demoDate,
        read: false,
      },
      {
        id: 'nt-2',
        title: 'November payslips are available',
        detail: 'Your statement is ready to review.',
        date: '2026-12-12',
        read: false,
        employeeId: 'emp-3',
      },
      {
        id: 'nt-3',
        title: 'Attendance review is due',
        detail: 'Review any missing entries before the next pay period.',
        date: '2026-12-11',
        dueDate: '2026-12-16',
        read: true,
      },
    ],
  }
}

const member = (
  role: Membership['role'],
  employeeId: string,
  organizationId = 'juniper',
): Membership => ({
  role,
  employeeId,
  organizationId,
  organization: organizationId === 'juniper' ? 'Juniper Studio' : 'Saffron Works',
  onboarded: true,
  ...(role === 'manager' ? { departmentId: 'ops' } : {}),
})

export const accounts: Record<string, Session> = {
  'owner@tavernum.test': {
    name: 'Ananya Rao',
    email: 'owner@tavernum.test',
    platformAdmin: false,
    memberships: [member('owner', 'emp-1'), member('owner', 'emp-1', 'saffron')],
  },
  'manager@tavernum.test': {
    name: 'Rohan Menon',
    email: 'manager@tavernum.test',
    platformAdmin: false,
    memberships: [member('manager', 'emp-2')],
  },
  'employee@tavernum.test': {
    name: 'Priya Sharma',
    email: 'employee@tavernum.test',
    platformAdmin: false,
    memberships: [member('employee', 'emp-3')],
  },
  'admin@tavernum.test': {
    name: 'Maya Thomas',
    email: 'admin@tavernum.test',
    platformAdmin: true,
    memberships: [],
  },
}
