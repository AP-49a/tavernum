import { setupServer } from 'msw/node'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { api, ApiError } from '../../src/services/api-client'
import { handlers } from '../../src/mocks/handlers'
import type {
  Employee,
  LeaveBalance,
  ListResult,
  Notice,
  PayrollRun,
} from '../../src/services/contracts'

const server = setupServer(...handlers)
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterAll(() => server.close())
const login = (role: string) =>
  api('/auth/login', {
    method: 'POST',
    body: { email: role + '@tavernum.test', password: 'Demo12345!' },
  })

describe('mock API boundaries', () => {
  it('scopes employee rows and rejects payroll and out-of-tenant reads by a manager', async () => {
    await login('manager')
    const list = await api<ListResult<Employee>>('/organizations/juniper/employees')
    expect(list.items.length).toBeGreaterThan(0)
    expect(list.items.every((item) => item.departmentId === 'ops')).toBe(true)
    await expect(api('/organizations/juniper/payroll')).rejects.toMatchObject({ status: 403 })
    await expect(api('/organizations/saffron/employees')).rejects.toMatchObject({ status: 403 })
  })
  it('keeps records isolated across two authorized workspaces', async () => {
    await login('owner')
    const first = await api<ListResult<Employee>>('/organizations/juniper/employees')
    const other = await api<ListResult<Employee>>('/organizations/saffron/employees')
    expect(first.items[0].code).toMatch(/^JUN-/)
    expect(other.items[0].code).toMatch(/^SAF-/)
    const runs = await api<ListResult<PayrollRun>>('/organizations/juniper/payroll')
    const draft = runs.items.find((run) => run.status === 'Draft')
    expect(draft).toBeDefined()
    await expect(
      api('/organizations/juniper/payroll/' + draft?.id, {
        method: 'PATCH',
        body: { status: 'Approved' },
      }),
    ).rejects.toMatchObject({ status: 422 })
  })
  it('rejects duplicate check-ins and expires access after logout', async () => {
    await login('employee')
    const check = () =>
      api('/organizations/juniper/attendance/check', { method: 'POST', body: { action: 'in' } })
    await check()
    await expect(check()).rejects.toMatchObject({ status: 409 })
    const slips = await api<ListResult<{ employeeId: string }>>('/organizations/juniper/payslips')
    expect(slips.items.map((item) => item.employeeId)).toEqual(['emp-3'])
    await api('/auth/logout', { method: 'POST' })
    await expect(api('/auth/session')).rejects.toBeInstanceOf(ApiError)
    await expect(api('/organizations/juniper/attendance')).rejects.toMatchObject({ status: 401 })
  })
  it('updates the employee’s balance and inbox after a leave approval', async () => {
    await login('owner')
    await api('/organizations/juniper/leave/lv-101', {
      method: 'PATCH',
      body: { status: 'Approved', response: 'Coverage confirmed.' },
    })
    await login('employee')
    const balances = await api<ListResult<LeaveBalance>>('/organizations/juniper/balances')
    expect(balances.items.find((item) => item.type === 'Casual')?.used).toBe(5)
    const inbox = await api<ListResult<Notice>>('/organizations/juniper/notifications')
    expect(inbox.items.some((notice) => notice.title === 'Leave request approved' && !notice.read)).toBe(
      true,
    )
  })
})
