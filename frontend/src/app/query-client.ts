import { QueryCache, QueryClient } from '@tanstack/react-query'
import { ApiError } from '../services/api-client'

const queryCache = new QueryCache({
  onError: (error, query) => {
    if (error instanceof ApiError && error.status === 401 && query.queryKey[0] !== 'session')
      queryClient.setQueryData(['session'], null)
  },
})

export const queryClient = new QueryClient({
  queryCache,
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: (attempts, error) =>
        attempts < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
})
