import { describe, expect, it } from 'vitest'
import {
  addDays,
  formatDate,
  localClock,
  localTimestamp,
  money,
  workingTime,
} from '../../src/utils/format'
import { can, membershipHome } from '../../src/utils/permissions'
import { authSchema } from '../../src/features/auth/schema'

describe('workspace formatting', () => {
  it('keeps date-only values stable and displays the organization clock', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(formatDate('2026-12-14')).toContain('14 Dec')
    const time = localTimestamp('2026-12-14', '09:15', 'Asia/Kolkata')
    expect(time).toBe('2026-12-14T03:45:00.000Z')
    expect(localClock(time, 'Asia/Kolkata')).toBe('09:15')
    expect(workingTime(time, '2026-12-14T12:15:00.000Z', 30)).toBe('8h 00m')
    expect(workingTime(time, '', 0)).toBe('—')
  })
  it('formats integer paise with Indian grouping', () => {
    expect(money(128004050)).toBe('₹12,80,040.50')
  })
})

describe('membership access', () => {
  it('keeps payroll and admin capabilities separate', () => {
    expect(can('owner', 'payroll')).toBe(true)
    expect(can('manager', 'payroll')).toBe(false)
    expect(can('admin', 'payroll')).toBe(false)
    expect(can('employee', 'workspace')).toBe(false)
    expect(
      membershipHome({
        organizationId: 'org a',
        organization: 'A',
        employeeId: 'e',
        role: 'owner',
        onboarded: false,
      }),
    ).toBe('/onboarding/org%20a')
  })
})

describe('registration validation', () => {
  it('requires business details and a valid email and password', () => {
    expect(
      authSchema('register').safeParse({
        name: 'Dev',
        business: 'Studio',
        email: 'bad-email',
        password: 'short',
        size: '',
        industry: '',
      }).success,
    ).toBe(false)
    expect(
      authSchema('register').safeParse({
        name: 'Dev Rao',
        business: 'Studio',
        email: 'dev@example.test',
        password: 'Sample123',
        size: '1–15 employees',
        industry: 'Retail',
      }).success,
    ).toBe(true)
  })
})
