const marketingOrigin = import.meta.env.VITE_MARKETING_URL || 'http://localhost:5173'

export function marketingUrl(path: string) {
  return new URL(path, marketingOrigin).href
}
