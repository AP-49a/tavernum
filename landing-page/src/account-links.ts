const appUrl = import.meta.env.VITE_APP_URL || 'http://localhost:5174'

export function accountUrl(path: string) {
  return new URL(path, appUrl).href
}
