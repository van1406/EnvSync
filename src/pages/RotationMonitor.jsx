import { useMemo, useState } from 'react'
import { AlertTriangle, Clock, KeyRound, Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import {
  Badge,
  Button,
  EmptyState,
  Field,
  GlassCard,
  Modal,
  PageHeader,
  SampleBadge,
  Select,
} from '../components/ui.jsx'
import { encryptValue, fingerprintValue } from '../lib/crypto.js'
import { fingerprintGroups, rotationState } from '../lib/insights.js'
import { relativeTime } from '../lib/format.js'

export default function RotationMonitor() {
  const { projects, environments, secrets, saveSecrets, logEvent } = useWorkspace()
  const { keys } = useAuth()
  const toast = useToast()

  const [projectId, setProjectId] = useState(projects[0]?.id || '')
  const project = projects.find((p) => p.id === projectId)

  const [rotateTarget, setRotateTarget] = useState(null)
  const [newValue, setNewValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const projectEnvs = environments.filter((e) => e.project_id === projectId)
  const projectSecrets = useMemo(() => {
    const ids = new Set(projectEnvs.map((e) => e.id))
    return secrets.filter((s) => ids.has(s.environment_id))
  }, [projectEnvs, secrets])

  const groups = useMemo(
    () => (project ? fingerprintGroups(project.id, environments, secrets) : []),
    [project, environments, secrets],
  )

  const rows = projectSecrets
    .map((secret) => {
      const env = environments.find((e) => e.id === secret.environment_id)
      const group = groups.find((g) => g.key === secret.key)
      return { secret, env, state: rotationState(secret), consistent: group?.consistent ?? true }
    })
    .sort((a, b) => a.state.remaining - b.state.remaining)

  const overdue = rows.filter((r) => r.state.overdue)
  const dueSoon = rows.filter((r) => r.state.dueSoon)
  const inconsistent = rows.filter((r) => !r.consistent)

  async function doRotate() {
    setError('')
    if (!newValue) return setError('Enter the new secret value.')
    setBusy(true)
    try {
      const cipher = await encryptValue(keys.aesKey, newValue)
      const fingerprint = await fingerprintValue(keys.hmacKey, newValue)
      await saveSecrets(rotateTarget.secret.environment_id, [
        {
          key: rotateTarget.secret.key,
          ciphertext: cipher.ciphertext,
          iv: cipher.iv,
          alg: cipher.alg,
          fingerprint,
          rotationDays: rotateTarget.secret.rotation_days,
        },
      ])
      await logEvent({
        type: 'secret.rotated',
        message: `Secret ${rotateTarget.secret.key} rotated in ${rotateTarget.env?.name}`,
        severity: 'success',
        projectId,
      })
      toast.success(`${rotateTarget.secret.key} rotated. The rotation clock restarted.`)
      setRotateTarget(null)
      setNewValue('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!projects.length) {
    return (
      <div>
        <PageHeader title="Secret Rotation Monitor" subtitle="Track rotation age and fingerprint consistency." icon={KeyRound} />
        <EmptyState
          icon={KeyRound}
          title="No secrets to monitor"
          description="Create a project and import secrets to start tracking rotation deadlines."
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Secret Rotation Monitor"
        subtitle="Rotation age is measured from the last recorded change — not a provider expiry date."
        icon={KeyRound}
        actions={
          <Select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="min-w-[190px]">
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}{p.demo ? ' (sample)' : ''}</option>
            ))}
          </Select>
        }
      />

      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        {[
          ['Overdue', overdue.length, 'red', Clock],
          ['Due within 5 days', dueSoon.length, 'amber', AlertTriangle],
          ['Fingerprint inconsistencies', inconsistent.length, 'violet', RefreshCw],
        ].map(([label, value, tone, Icon]) => (
          <GlassCard key={label} className="p-4 flex items-center gap-3">
            <span className={`grid place-items-center h-10 w-10 rounded-xl shrink-0 ${
              tone === 'red' ? 'bg-rose-500/12 border border-rose-400/25 text-rose-300'
                : tone === 'amber' ? 'bg-amber-400/12 border border-amber-400/25 text-amber-300'
                : 'bg-violet-500/12 border border-violet-400/25 text-violet-300'
            }`}>
              <Icon size={18} />
            </span>
            <div>
              <p className="text-[10.5px] uppercase tracking-wider text-muted font-bold">{label}</p>
              <p className="text-xl font-extrabold tabular-nums">{value}</p>
            </div>
          </GlassCard>
        ))}
      </div>

      {project?.demo ? <div className="mb-3"><SampleBadge /></div> : null}

      {rows.length ? (
        <GlassCard className="overflow-hidden">
          <div className="scroll-x">
            <table className="data-table min-w-[880px]">
              <thead>
                <tr>
                  <th>Secret</th>
                  <th>Environment</th>
                  <th>Last updated</th>
                  <th>Rotation</th>
                  <th>Fingerprint</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ secret, env, state, consistent }) => (
                  <tr key={secret.id}>
                    <td className="mono text-[12px] text-[color:var(--text)] whitespace-nowrap">{secret.key}</td>
                    <td className="text-[11.5px] whitespace-nowrap">{env?.name || '—'}</td>
                    <td className="text-[11.5px] whitespace-nowrap">{relativeTime(secret.updated_at)}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Badge tone={state.overdue ? 'red' : state.dueSoon ? 'amber' : 'green'}>
                          {state.overdue ? `${Math.abs(state.remaining)}d overdue` : `${state.remaining}d left`}
                        </Badge>
                        <span className="text-[10.5px] text-muted">{state.age}/{state.period}d</span>
                      </div>
                    </td>
                    <td>
                      <Badge tone={consistent ? 'green' : 'amber'}>
                        {consistent ? 'consistent' : 'differs'}
                      </Badge>
                    </td>
                    <td className="text-right">
                      <Button
                        variant="ghost"
                        className="h-7 text-[11.5px] px-2.5"
                        onClick={() => { setRotateTarget({ secret, env }); setNewValue(''); setError('') }}
                      >
                        Rotate
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      ) : (
        <EmptyState
          icon={KeyRound}
          title="No secrets in this project"
          description="Import a .env file into one of this project's environments to start monitoring rotation."
        />
      )}

      {overdue.length || inconsistent.length ? (
        <GlassCard className="p-4 mt-3">
          <p className="text-[11px] uppercase tracking-wider text-muted font-bold mb-2">Alerts</p>
          <div className="space-y-1.5">
            {overdue.slice(0, 5).map(({ secret, env, state }) => (
              <p key={`o-${secret.id}`} className="text-[11.5px] text-rose-300 inline-flex items-start gap-1.5">
                <AlertTriangle size={12} className="mt-0.5 shrink-0" />
                {secret.key} in {env?.name} has not been rotated for {state.age} days (limit {state.period}).
              </p>
            ))}
            {inconsistent.slice(0, 5).map(({ secret, env }) => (
              <p key={`i-${secret.id}`} className="text-[11.5px] text-amber-300 inline-flex items-start gap-1.5">
                <ShieldCheck size={12} className="mt-0.5 shrink-0" />
                {secret.key} in {env?.name} still holds a fingerprint that differs from other environments.
              </p>
            ))}
          </div>
        </GlassCard>
      ) : null}

      <p className="text-[11px] text-muted mt-3.5 leading-relaxed">
        EnvSync does not claim a secret has expired. An overdue badge means the value has not changed
        within its configured rotation period; provider-side expiry would require an API integration.
      </p>

      <Modal
        open={Boolean(rotateTarget)}
        onClose={() => setRotateTarget(null)}
        title="Rotate secret"
        subtitle={rotateTarget ? `${rotateTarget.secret.key} · ${rotateTarget.env?.name}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setRotateTarget(null)}>Cancel</Button>
            <Button onClick={doRotate} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              Encrypt & rotate
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="rotate-value">New value</label>
            <textarea
              id="rotate-value"
              className="field mono text-[12.5px]"
              rows={3}
              spellCheck={false}
              autoFocus
              placeholder="Paste the new secret"
              value={newValue}
              onChange={(e) => setNewValue(e.target.value)}
            />
          </div>
          <div>
            <Field
              label="Rotation period (days)"
              type="number"
              min={1}
              max={365}
              value={rotateTarget?.secret.rotation_days || 30}
              onChange={(e) =>
                setRotateTarget((prev) =>
                  prev ? { ...prev, secret: { ...prev.secret, rotation_days: Number(e.target.value) } } : prev,
                )
              }
            />
          </div>
          {error ? <p className="text-[12px] text-rose-400">{error}</p> : null}
          <p className="text-[11px] text-muted leading-relaxed">
            The new value is encrypted locally. The fingerprint change resets the rotation clock.
          </p>
        </div>
      </Modal>
    </div>
  )
}
