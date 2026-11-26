import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitCompareArrows,
  Loader2,
  RefreshCw,
  Radar,
  ShieldCheck,
} from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import {
  Badge,
  Button,
  EmptyState,
  GlassCard,
  Modal,
  PageHeader,
  SampleBadge,
  Select,
} from '../components/ui.jsx'
import { DRIFT_STATUS, compareEnv, environmentsFor, secretsFor } from '../lib/insights.js'
import { relativeTime } from '../lib/format.js'

export default function DriftDetection() {
  const { projects, environments, secrets, saveSecrets, logEvent } = useWorkspace()
  const toast = useToast()
  const [params] = useSearchParams()

  const [projectId, setProjectId] = useState(projects[0]?.id || '')
  const project = projects.find((p) => p.id === projectId)
  const envs = useMemo(() => environmentsFor(projectId, environments), [projectId, environments])

  const [sourceId, setSourceId] = useState('')
  const [targetId, setTargetId] = useState(params.get('target') || '')
  const [selected, setSelected] = useState([])
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!projects.length) return
    if (!projects.some((p) => p.id === projectId)) setProjectId(projects[0].id)
  }, [projects, projectId])

  useEffect(() => {
    if (!envs.length) {
      setSourceId('')
      setTargetId('')
      return
    }
    const target = envs.find((e) => e.id === targetId)
    const nextTarget = target || envs[1] || envs[0]
    const nextSource = envs.find((e) => e.id !== nextTarget.id) || envs[0]
    setSourceId((prev) => (envs.some((e) => e.id === prev) ? prev : nextSource.id))
    setTargetId(nextTarget.id)
    setSelected([])
  }, [envs]) // eslint-disable-line react-hooks/exhaustive-deps

  const source = envs.find((e) => e.id === sourceId)
  const target = envs.find((e) => e.id === targetId)

  const comparison = useMemo(() => {
    if (!source || !target || source.id === target.id) return null
    return compareEnv(secretsFor(source.id, secrets), secretsFor(target.id, secrets))
  }, [source, target, secrets])

  const syncable = comparison
    ? comparison.rows.filter((r) => r.source).map((r) => r.key)
    : []

  const rowsToSync = comparison
    ? comparison.rows.filter((r) => selected.includes(r.key) && r.source)
    : []

  async function doSync() {
    setBusy(true)
    try {
      const payload = rowsToSync.map((r) => ({
        key: r.key,
        ciphertext: r.source.ciphertext,
        iv: r.source.iv,
        alg: r.source.alg || 'AES-256-GCM',
        fingerprint: r.source.fingerprint,
        rotationDays: r.source.rotation_days,
      }))
      // Encrypted sync: ciphertext is moved as-is. Nothing is decrypted here.
      await saveSecrets(target.id, payload)
      await logEvent({
        type: 'environment.synchronized',
        message: `${payload.length} encrypted variables synced from ${source.name} to ${target.name}`,
        severity: 'success',
        projectId,
      })
      toast.success(`${payload.length} encrypted variables synced into ${target.name}.`)
      setSelected([])
      setConfirmOpen(false)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!projects.length) {
    return (
      <div>
        <PageHeader title="Drift Detection" subtitle="Compare environments and resolve configuration differences." icon={Radar} />
        <EmptyState
          icon={Radar}
          title="Nothing to compare yet"
          description="Create a project with at least two environments, or load the sample workspace to see drift detection immediately."
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Drift Detection"
        subtitle="Variable names and HMAC fingerprints reveal differences without exposing values."
        icon={Radar}
        actions={
          <Badge tone="blue" dot>Green matched · red missing · orange changed · blue new</Badge>
        }
      />

      <GlassCard className="p-3.5 sm:p-4 mb-4">
        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <Select label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}{p.demo ? ' (sample)' : ''}</option>
            ))}
          </Select>
          <Select
            label="Source environment"
            value={sourceId}
            onChange={(e) => { setSourceId(e.target.value); setSelected([]) }}
          >
            {envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
          <Select
            label="Target environment"
            value={targetId}
            onChange={(e) => { setTargetId(e.target.value); setSelected([]) }}
          >
            {envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </Select>
        </div>
        {project?.demo ? <div className="mt-3"><SampleBadge /></div> : null}
      </GlassCard>

      {envs.length < 2 ? (
        <EmptyState
          icon={GitCompareArrows}
          title="Two environments are needed"
          description="Add another environment to this project to compare configuration drift."
        />
      ) : !comparison ? (
        <EmptyState
          icon={AlertTriangle}
          title="Choose two different environments"
          description="Source and target must be different to compare configuration."
        />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {[
              ['Matched', comparison.counts.matched, 'green', CheckCircle2],
              ['Changed fingerprints', comparison.counts.changed, 'amber', RefreshCw],
              ['Missing in target', comparison.counts.missing, 'red', AlertTriangle],
              ['Newly added', comparison.counts.new, 'blue', ShieldCheck],
            ].map(([label, value, tone, Icon]) => (
              <GlassCard key={label} className="p-4">
                <div className="flex items-center justify-between">
                  <p className="text-[10.5px] uppercase tracking-wider font-bold text-muted">{label}</p>
                  <Icon size={15} className={`text-${tone === 'green' ? 'emerald' : tone === 'amber' ? 'amber' : tone === 'red' ? 'rose' : 'blue'}-400`} />
                </div>
                <p className="text-2xl font-extrabold mt-1.5 tabular-nums">{value}</p>
              </GlassCard>
            ))}
          </div>

          <GlassCard className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 border-b hairline">
              <div className="flex items-center gap-2 text-[12.5px]">
                <span className="font-semibold">{source.name}</span>
                <ArrowRight size={13} className="text-muted" />
                <span className="font-semibold">{target.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="text-[11.5px] text-muted hover:text-white transition-colors"
                  onClick={() =>
                    setSelected(
                      selected.length === syncable.length ? [] : syncable,
                    )
                  }
                >
                  {selected.length === syncable.length ? 'Clear selection' : 'Select all syncable'}
                </button>
                <Button
                  onClick={() => setConfirmOpen(true)}
                  disabled={!rowsToSync.length}
                  className="h-8 text-[12px]"
                >
                  Sync {rowsToSync.length || ''} encrypted
                </Button>
              </div>
            </div>

            <div className="scroll-x">
              <table className="data-table min-w-[780px]">
                <thead>
                  <tr>
                    <th className="w-9" />
                    <th>Variable</th>
                    <th>Source</th>
                    <th>Target</th>
                    <th>Status</th>
                    <th>Suggested resolution</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.rows.map((row) => {
                    const meta = DRIFT_STATUS[row.status]
                    const canSync = Boolean(row.source)
                    return (
                      <tr key={row.key}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Select ${row.key}`}
                            checked={selected.includes(row.key)}
                            disabled={!canSync}
                            onChange={(e) =>
                              setSelected((prev) =>
                                e.target.checked
                                  ? [...prev, row.key]
                                  : prev.filter((k) => k !== row.key),
                              )
                            }
                            className="h-3.5 w-3.5 accent-indigo-500"
                          />
                        </td>
                        <td className="mono text-[12px] text-[color:var(--text)] whitespace-nowrap">{row.key}</td>
                        <td className="text-[11.5px] whitespace-nowrap">
                          {row.source ? relativeTime(row.source.updated_at) : <span className="text-muted">—</span>}
                        </td>
                        <td className="text-[11.5px] whitespace-nowrap">
                          {row.target ? relativeTime(row.target.updated_at) : <span className="text-muted">—</span>}
                        </td>
                        <td><Badge tone={meta.tone}>{meta.label}</Badge></td>
                        <td className="text-[11.5px] leading-snug">
                          {row.status === 'matched' && 'No action needed.'}
                          {row.status === 'changed' && `Copy from ${source.name} or rotate the ${target.name} value.`}
                          {row.status === 'missing' && `Adds ${row.key} to ${target.name} on next sync.`}
                          {row.status === 'new' && `Only in ${source.name} — absent from ${target.name}.`}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
            <p className="text-[11px] text-muted">
              Sync copies ciphertext between environments. Existing values in {target.name} are only
              replaced after you confirm.
            </p>
            <p className="text-[11px] text-muted">
              {comparison.counts.matched}/{comparison.total} variables match
            </p>
          </div>
        </>
      )}

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Synchronize encrypted configuration?"
        subtitle="Ciphertext is copied as-is. Nothing is decrypted during sync."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button onClick={doSync} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <GitCompareArrows size={15} />}
              Confirm sync
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-secondary leading-relaxed mb-3">
          {rowsToSync.length} variable{rowsToSync.length === 1 ? '' : 's'} will be written to{' '}
          <span className="font-semibold text-[color:var(--text)]">{target?.name}</span> from{' '}
          <span className="font-semibold text-[color:var(--text)]">{source?.name}</span>.
        </p>
        <div className="glass-soft p-3 max-h-44 overflow-y-auto">
          {rowsToSync.map((r) => (
            <div key={r.key} className="flex items-center justify-between gap-2 py-1 text-[11.5px]">
              <span className="mono truncate">{r.key}</span>
              <Badge tone={r.target ? 'amber' : 'blue'}>
                {r.target ? 'overwrites existing' : 'adds new'}
              </Badge>
            </div>
          ))}
        </div>
        {rowsToSync.some((r) => r.target) ? (
          <p className="text-[11.5px] text-amber-300 mt-3 leading-relaxed inline-flex items-start gap-1.5">
            <AlertTriangle size={12} className="mt-0.5 shrink-0" />
            {rowsToSync.filter((r) => r.target).length} existing secret(s) will be overwritten in {target?.name}.
          </p>
        ) : null}
      </Modal>
    </div>
  )
}
