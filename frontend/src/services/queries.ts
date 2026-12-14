import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError, clearCsrfToken } from './api-client'
import type {
  Employee,
  ListFilters,
  ListResult,
  Organization,
  Resource,
  ResourceMap,
  Session,
  Summary,
} from './contracts'

const sessionKey = ['session'] as const

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async ({ signal }) => {
      try {
        return await api<Session>('/auth/session', { signal })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    retry: false,
  })
}

export function useAccountAction(path: string) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<{ session?: Session; message?: string }>(path, { method: 'POST', body }),
    onSuccess: async ({ session }) => {
      if (!session) return
      await client.cancelQueries({ queryKey: ['tenant'] })
      client.removeQueries({ queryKey: ['tenant'] })
      client.setQueryData(sessionKey, session)
    },
  })
}

export function useSignOut() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      try {
        await api('/auth/logout', { method: 'POST' })
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error
      }
    },
    onSuccess: async () => {
      clearCsrfToken()
      await client.cancelQueries()
      client.clear()
      client.setQueryData(sessionKey, null)
    },
  })
}

export function tenantPath(id: string) {
  return '/organizations/' + encodeURIComponent(id)
}
export const tenantKey = (id: string) => ['tenant', id] as const

export function useResource<K extends Resource>(orgId: string, resource: K, filters: ListFilters = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined && value !== '') search.set(key, String(value))
  return useQuery({
    queryKey: [...tenantKey(orgId), resource, filters],
    queryFn: ({ signal }) =>
      api<ListResult<ResourceMap[K]>>(
        tenantPath(orgId) + '/' + resource + (search.size ? '?' + search : ''),
        { signal },
      ),
  })
}

export function useEmployee(orgId: string, employeeId: string) {
  return useQuery({
    queryKey: [...tenantKey(orgId), 'employee', employeeId],
    queryFn: ({ signal }) =>
      api<Employee>(tenantPath(orgId) + '/employees/' + encodeURIComponent(employeeId), { signal }),
  })
}

export function useResourceWrite<K extends Resource>(orgId: string, resource: K) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Partial<ResourceMap[K]> }) =>
      api<ResourceMap[K]>(
        tenantPath(orgId) + '/' + resource + (id ? '/' + encodeURIComponent(id) : ''),
        { method: id ? 'PATCH' : 'POST', body },
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: tenantKey(orgId) }),
  })
}

export function useOrganization(orgId: string) {
  return useQuery({
    queryKey: [...tenantKey(orgId), 'organization'],
    queryFn: ({ signal }) => api<Organization>(tenantPath(orgId), { signal }),
  })
}

export function useSummary(orgId: string) {
  return useQuery({
    queryKey: [...tenantKey(orgId), 'summary'],
    queryFn: ({ signal }) => api<Summary>(tenantPath(orgId) + '/summary', { signal }),
  })
}
