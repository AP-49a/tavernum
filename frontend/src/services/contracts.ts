export type Role = 'owner' | 'manager' | 'employee' | 'admin'
export type Membership = {
  organizationId: string
  organization: string
  role: Exclude<Role, 'admin'>
  employeeId: string
  departmentId?: string
  onboarded: boolean
}
export type Session = { name: string; email: string; platformAdmin: boolean; memberships: Membership[] }
export type Employee = {
  id: string
  code: string
  name: string
  email: string
  departmentId: string
  designation: string
  status: 'Active' | 'Archived' | 'Invited'
  joined: string
  hasAccount?: boolean
  invitationExpiresAt?: string
}
export type InvitationDelivery = {
  employeeId: string
  expiresAt: string
} & ({ delivery: 'sent' } | { delivery: 'manual' | 'failed'; url: string })
export type Department = { id: string; name: string; manager: string; description: string }
export const attendanceStatuses = [
  'Present',
  'Absent',
  'Late',
  'On Leave',
  'Half Day',
  'Holiday',
  'Not Recorded',
] as const
export type AttendanceStatus = (typeof attendanceStatuses)[number]
export type Attendance = {
  id: string
  employeeId: string
  employeeName?: string
  date: string
  checkIn: string
  checkOut: string
  breakMinutes: number
  status: AttendanceStatus
}
export type TodayAttendance = { date: string; timezone: string; entry: Attendance | null }
export type Correction = {
  id: string
  employeeId: string
  date: string
  reason: string
  status: Decision
  response?: string
}
export type Shift = {
  id: string
  employeeId: string
  employeeName?: string
  title: string
  date: string
  start: string
  end: string
  status: 'Draft' | 'Published'
  revision?: number
}
export type ShiftTemplate = {
  id: string
  title: string
  start: string
  end: string
  color: 'sage' | 'gold'
}
export const leaveTypes = ['Casual', 'Sick', 'Earned', 'Unpaid', 'Custom'] as const
export type LeaveType = (typeof leaveTypes)[number]
export type Decision = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled'
export type Leave = {
  id: string
  employeeId: string
  type: LeaveType
  from: string
  to: string
  reason: string
  status: Decision
  response?: string
}
export type LeaveBalance = {
  id: string
  employeeId: string
  type: LeaveType
  allocated: number
  used: number
}
export type Holiday = { id: string; title: string; date: string }
export type PayrollRun = {
  id: string
  period: string
  status: 'Draft' | 'Approved' | 'Payslips generated'
  grossPaise: number
  deductionPaise: number
  exceptions: number
  reviewed: boolean
  attendanceReviewed: boolean
  exceptionNote?: string
}
export type Payslip = {
  id: string
  employeeId: string
  period: string
  grossPaise: number
  deductionPaise: number
  status: 'Available' | 'Draft'
}
export type Notice = {
  id: string
  title: string
  detail: string
  date: string
  read: boolean
  dueDate?: string
  employeeId?: string
}
export type Organization = {
  id: string
  name: string
  industry: string
  city: string
  timezone: string
  workingDays: string[]
  start: string
  end: string
  leavePolicy: string
  attendancePolicy: string
}
export type Onboarding = Pick<
  Organization,
  'name' | 'industry' | 'city' | 'timezone' | 'workingDays' | 'start' | 'end'
> & { holiday?: string; department: string; inviteEmail?: string }
export type Summary = {
  date: string
  people: number
  current: { present: number; absent: number; leave: number; unrecorded: number }
  week: { label: string; present: number; scheduled: number }[]
  shifts: { id: string; employee: string; title: string; time: string }[]
  approvals: number
  departments: { name: string; count: number }[]
  holidays: Holiday[]
  activity: Notice[]
  payroll?: { period: string; netPaise: number; status: PayrollRun['status'] }
}
export type ResourceMap = {
  employees: Employee
  departments: Department
  attendance: Attendance
  corrections: Correction
  shifts: Shift
  templates: ShiftTemplate
  leave: Leave
  balances: LeaveBalance
  holidays: Holiday
  payroll: PayrollRun
  payslips: Payslip
  notifications: Notice
}
export type Resource = keyof ResourceMap
export type TenantData = { organization: Organization } & { [K in Resource]: ResourceMap[K][] }
export type ListResult<T> = { items: T[]; total: number }
export type WeeklySchedule = ListResult<Shift> & {
  week: string
  timezone: string
  people: { id: string; name: string }[]
  draftVersion: string
}
export type ListFilters = {
  q?: string
  status?: string
  department?: string
  date?: string
  month?: string
  page?: number
  pageSize?: number
  sort?: 'name' | '-name'
}
