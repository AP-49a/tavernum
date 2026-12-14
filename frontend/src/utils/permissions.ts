import type { Membership, Role } from '../services/contracts'

const owners = ['employees:write', 'organization:write', 'payroll', 'subscription']
const operators = ['workspace', 'operations', 'reports', 'employees:read']

export type Capability =
  | 'workspace'
  | 'operations'
  | 'reports'
  | 'employees:read'
  | 'employees:write'
  | 'organization:write'
  | 'payroll'
  | 'subscription'
  | 'employee'
  | 'admin'
const permissions: Record<Role, readonly string[]> = {
  owner: [...operators, ...owners],
  manager: operators,
  employee: ['employee'],
  admin: ['admin'],
}

export function can(role: Role, capability: Capability) {
  return permissions[role].includes(capability)
}

export function membershipHome(membership: Membership) {
  if (!membership.onboarded) return '/onboarding/' + encodeURIComponent(membership.organizationId)
  if (membership.role === 'employee')
    return '/employee/dashboard?organization=' + encodeURIComponent(membership.organizationId)
  return '/workspace/' + encodeURIComponent(membership.organizationId) + '/dashboard'
}
