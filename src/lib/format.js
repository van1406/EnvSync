export function relativeTime(iso) {
  if (!iso) return '—'
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return '—'
  const diff = Date.now() - then
  const minutes = Math.round(diff / 60000)
  if (Math.abs(minutes) < 1) return 'just now'
  if (Math.abs(minutes) < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 30) return `${days}d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function daysBetween(a, b = Date.now()) {
  return Math.floor((b - new Date(a).getTime()) / 86400000)
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

/** Health score: 100 minus weighted issues, clamped 0-100. */
export function healthScore({ drift = 0, missing = 0, stale = 0, leaks = 0 }) {
  const score = 100 - drift * 6 - missing * 3 - stale * 4 - leaks * 10
  return clamp(Math.round(score), 0, 100)
}

export function healthLabel(score) {
  if (score >= 85) return { label: 'Healthy', tone: 'green' }
  if (score >= 60) return { label: 'Warning', tone: 'amber' }
  return { label: 'Critical', tone: 'red' }
}

export function severityTone(severity) {
  if (severity === 'critical' || severity === 'high') return 'red'
  if (severity === 'warning' || severity === 'medium') return 'amber'
  if (severity === 'success') return 'green'
  return 'blue'
}

export const SEVERITY_RANK = { critical: 0, high: 1, warning: 2, medium: 2, info: 3, low: 3, success: 4 }
