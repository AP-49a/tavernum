const apiOrigin = import.meta.env.VITE_API_URL?.replace(/\/+$/, '') || '/api/v1'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export function messageFor(error: unknown) {
  if (error instanceof ApiError) return error.message
  return 'Something went wrong. Try again.'
}

export function apiUrl(path: string) {
  return apiOrigin + path
}

type ApiOptions = { signal?: AbortSignal; method?: 'GET' | 'POST' | 'PATCH'; body?: unknown }
let csrfToken: string | null = null

export async function api<T>(
  path: string,
  { signal, method = 'GET', body }: ApiOptions = {},
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (method !== 'GET' && csrfToken) headers.set('X-CSRF-Token', csrfToken)

  let response: Response
  try {
    response = await fetch(apiUrl(path), {
      method,
      signal,
      credentials: 'include',
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0, 'The workspace service is unavailable. Check your connection and try again.')
  }
  const updatedToken = response.headers.get('X-CSRF-Token')
  if (updatedToken) csrfToken = updatedToken
  if (response.status === 204) return undefined as T
  const content = response.headers.get('content-type') ?? ''
  if (!content.includes('json'))
    throw new ApiError(
      503,
      'The workspace service is unavailable. A connected API or the local demo is required.',
    )
  const result = (await response.json()) as T & { message?: string }
  if (!response.ok) {
    const fallback =
      response.status === 401
        ? 'Your session has expired.'
        : response.status === 403
          ? 'You do not have access to this workspace.'
          : response.status === 404
            ? 'This record could not be found.'
            : 'The workspace could not complete this request.'
    throw new ApiError(
      response.status,
      response.status < 500 && typeof result?.message === 'string' ? result.message : fallback,
    )
  }
  return result
}

export function clearCsrfToken() {
  csrfToken = null
}
