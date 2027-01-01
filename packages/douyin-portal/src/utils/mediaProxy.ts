export function toMediaProxyUrl(raw: string): string {
  if (!raw) return ''
  if (raw.startsWith('/api/') || raw.includes('/aweme/v1/web/media/proxy')) return raw
  const base = (import.meta.env.VITE_BASE_URL || '/api').replace(/\/$/, '')
  return `${base}/aweme/v1/web/media/proxy/?url=${encodeURIComponent(raw)}`
}
