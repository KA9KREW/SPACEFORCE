export function pvpApiUrl(): string | null {
  const raw = import.meta.env.VITE_PVP_API_URL?.trim()
  if (!raw) return null
  return raw.replace(/\/$/, '')
}

export function pvpWsUrl(path: string): string | null {
  const http = pvpApiUrl()
  if (!http) return null
  const ws = http.replace(/^http/, 'ws')
  return `${ws}${path.startsWith('/') ? path : `/${path}`}`
}

export function isLivePvpConfigured(): boolean {
  return Boolean(pvpApiUrl())
}
