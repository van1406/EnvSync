import { useMemo, useState } from 'react'
import { Activity, Download, Filter, Search } from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { Badge, Button, EmptyState, GlassCard, PageHeader, Select } from '../components/ui.jsx'
import { formatDate, relativeTime, severityTone } from '../lib/format.js'

const TYPES = [
  'all',
  'auth.login',
  'project.created',
  'project.updated',
  'project.deleted',
  'environment.created',
  'environment.imported',
  'environment.synchronized',
  'secrets.saved',
  'secret.created',
  'secret.deleted',
  'secret.rotated',
  'secrets.downloaded',
  'drift.detected',
  'fingerprint.mismatch',
  'schema.validated',
  'schema.saved',
  'leak.scanned',
  'leak.detected',
]

export default function ActivityLogs() {
  const { logs, projects } = useWorkspace()
  const [type, setType] = useState('all')
  const [severity, setSeverity] = useState('all')
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    return logs.filter((log) => {
      if (type !== 'all' && log.type !== type) return false
      if (severity !== 'all' && log.severity !== severity) return false
      if (query) {
        const q = query.toLowerCase()
        const project = projects.find((p) => p.id === log.project_id)
        if (!`${log.message} ${log.type} ${project?.name || ''}`.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [logs, type, severity, query, projects])

  function exportJson() {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'envsync-activity-log.json'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  return (
    <div>
      <PageHeader
        title="Security Activity Logs"
        subtitle="Chronological record of security events. Secret values are never logged."
        icon={Activity}
        actions={
          <Button variant="ghost" onClick={exportJson} disabled={!filtered.length}>
            <Download size={15} /> Export JSON
          </Button>
        }
      />

      <GlassCard className="p-3.5 mb-4">
        <div className="grid sm:grid-cols-[1fr_180px_160px] gap-2.5">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              className="field pl-9"
              placeholder="Search events…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search logs"
            />
          </div>
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => (
              <option key={t} value={t}>{t === 'all' ? 'All event types' : t}</option>
            ))}
          </Select>
          <Select value={severity} onChange={(e) => setSeverity(e.target.value)}>
            {['all', 'info', 'success', 'warning', 'critical'].map((s) => (
              <option key={s} value={s}>{s === 'all' ? 'All severities' : s}</option>
            ))}
          </Select>
        </div>
        <p className="text-[11px] text-muted mt-2 flex items-center gap-1.5">
          <Filter size={11} /> Showing {filtered.length} of {logs.length} events
        </p>
      </GlassCard>

      {filtered.length ? (
        <GlassCard className="p-2 sm:p-3">
          <ul>
            {filtered.map((log) => {
              const project = projects.find((p) => p.id === log.project_id)
              return (
                <li
                  key={log.id}
                  className="flex items-start gap-3 px-2.5 py-3 rounded-xl hover:bg-white/5 transition-colors border-b last:border-b-0"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                      log.severity === 'critical'
                        ? 'bg-rose-400'
                        : log.severity === 'warning'
                          ? 'bg-amber-400'
                          : log.severity === 'success'
                            ? 'bg-emerald-400'
                            : 'bg-sky-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] leading-snug">{log.message}</p>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1">
                      <span className="mono text-[10.5px] text-muted">{log.type}</span>
                      {project ? <span className="text-[10.5px] text-muted">· {project.name}</span> : null}
                      <span className="text-[10.5px] text-muted" title={formatDate(log.created_at)}>
                        · {relativeTime(log.created_at)}
                      </span>
                      <span className="text-[10.5px] text-muted">· {formatDate(log.created_at)}</span>
                    </div>
                  </div>
                  <Badge tone={severityTone(log.severity)} className="shrink-0">{log.severity}</Badge>
                </li>
              )
            })}
          </ul>
        </GlassCard>
      ) : (
        <EmptyState
          icon={Activity}
          title="No matching events"
          description="Adjust the filters, or run an action such as importing a .env file or validating a schema."
        />
      )}
    </div>
  )
}
