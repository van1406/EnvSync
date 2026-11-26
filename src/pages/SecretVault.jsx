import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  FileUp,
  KeyRound,
  Loader2,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
  Vault,
} from 'lucide-react'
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
import ImportEnvModal from '../components/ImportEnvModal.jsx'
import {
  decryptValue,
  encryptValue,
  fingerprintValue,
  shortFingerprint,
  stringifyEnv,
} from '../lib/crypto.js'
import { environmentsFor, rotationState, secretsFor } from '../lib/insights.js'
import { relativeTime } from '../lib/format.js'

export default function SecretVault() {
  const { projects, environments, secrets, saveSecrets, deleteSecret, logEvent } = useWorkspace()
  const { keys } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()

  const allEnvs = environments
  const [envId, setEnvId] = useState(params.get('env') || allEnvs[0]?.id || '')
  const [importOpen, setImportOpen] = useState(params.get('import') === '1')
  const [revealed, setRevealed] = useState({})
  const [confirmReveal, setConfirmReveal] = useState(null)
  const [addOpen, setAddOpen] = useState(false)
  const [form, setForm] = useState({
    key: '',
    value: '',
    rotationDays: Number(localStorage.getItem('envsync.rotationDays')) || 30,
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [downloadBusy, setDownloadBusy] = useState(false)
  const timers = useRef({})

  useEffect(() => {
    if (!allEnvs.length) return
    if (!allEnvs.some((e) => e.id === envId)) setEnvId(allEnvs[0].id)
  }, [allEnvs, envId])

  useEffect(() => {
    if (params.get('import') === '1') {
      setImportOpen(true)
      const next = new URLSearchParams(params)
      next.delete('import')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), [])

  const env = allEnvs.find((e) => e.id === envId)
  const project = projects.find((p) => p.id === env?.project_id)
  const rows = useMemo(() => secretsFor(envId, secrets), [envId, secrets])

  const hide = useCallback((id) => {
    setRevealed((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }, [])

  async function doReveal(secret) {
    try {
      const value = await decryptValue(keys.aesKey, secret.ciphertext, secret.iv)
      setRevealed((prev) => ({ ...prev, [secret.id]: value }))
      clearTimeout(timers.current[secret.id])
      timers.current[secret.id] = setTimeout(() => hide(secret.id), 20000)
      setConfirmReveal(null)
    } catch {
      toast.error('Could not decrypt with the current key. This secret was encrypted with a different master password.')
      setConfirmReveal(null)
    }
  }

  async function addSecret() {
    setError('')
    if (!/^[A-Za-z_][A-Za-z0-9_.]*$/.test(form.key.trim())) {
      return setError('Variable names must start with a letter or underscore and contain no spaces.')
    }
    if (rows.some((r) => r.key === form.key.trim())) {
      return setError('That variable already exists here. Delete it first or use a different name.')
    }
    setBusy(true)
    try {
      const cipher = await encryptValue(keys.aesKey, form.value)
      const fingerprint = await fingerprintValue(keys.hmacKey, form.value)
      await saveSecrets(envId, [
        {
          key: form.key.trim(),
          ciphertext: cipher.ciphertext,
          iv: cipher.iv,
          alg: cipher.alg,
          fingerprint,
          rotationDays: Number(form.rotationDays) || 30,
        },
      ])
      await logEvent({
        type: 'secret.created',
        message: `Secret ${form.key.trim()} encrypted and stored in ${env?.name}`,
        severity: 'success',
        projectId: env?.project_id,
      })
      toast.success('Secret encrypted and saved.')
      setForm({
        key: '',
        value: '',
        rotationDays: Number(localStorage.getItem('envsync.rotationDays')) || 30,
      })
      setAddOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function copy(secret) {
    try {
      const value = revealed[secret.id] ?? (await decryptValue(keys.aesKey, secret.ciphertext, secret.iv))
      await navigator.clipboard.writeText(value)
      toast.success('Value copied. Clear your clipboard when you are done.')
    } catch {
      toast.error('Copy failed. Reveal the value and copy it manually.')
    }
  }

  async function downloadEnv() {
    setDownloadBusy(true)
    try {
      const entries = []
      for (const secret of rows) {
        const value = await decryptValue(keys.aesKey, secret.ciphertext, secret.iv)
        entries.push({ key: secret.key, value })
      }
      const blob = new Blob([stringifyEnv(entries) + '\n'], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${(project?.name || 'envsync').toLowerCase().replace(/\s+/g, '-')}-${(env?.name || 'env').toLowerCase()}.env`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      await logEvent({
        type: 'secrets.downloaded',
        message: `Decrypted .env downloaded for ${env?.name} (${rows.length} variables)`,
        severity: 'warning',
        projectId: env?.project_id,
      })
      toast.success(`Downloaded ${rows.length} decrypted variables. Keep that file out of Git.`)
    } catch {
      toast.error('Download failed: could not decrypt one or more secrets.')
    } finally {
      setDownloadBusy(false)
    }
  }

  async function confirmDelete() {
    setBusy(true)
    try {
      await deleteSecret(deleteTarget.id)
      toast.success(`Secret ${deleteTarget.key} deleted.`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!allEnvs.length) {
    return (
      <div>
        <PageHeader title="Secret Vault" subtitle="AES-256-GCM encrypted variables, decrypted only in your browser." icon={Vault} />
        <EmptyState
          icon={Vault}
          title="No environments yet"
          description="Create a project and environment, then import a .env file to populate your encrypted vault."
          action={<Button onClick={() => setImportOpen(true)} disabled><FileUp size={15} /> Import .env</Button>}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Secret Vault"
        subtitle="Values are decrypted locally on demand. The server only holds ciphertext."
        icon={Vault}
        actions={
          <>
            <Button variant="ghost" onClick={() => setImportOpen(true)}>
              <FileUp size={15} /> Import .env
            </Button>
            <Button variant="ghost" onClick={downloadEnv} disabled={downloadBusy || !rows.length}>
              {downloadBusy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              Download .env
            </Button>
            <Button onClick={() => { setError(''); setAddOpen(true) }}>
              <Plus size={15} /> Add secret
            </Button>
          </>
        }
      />

      <GlassCard className="p-3.5 sm:p-4 mb-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <Select
          label="Environment"
          value={envId}
          onChange={(e) => setEnvId(e.target.value)}
          className="w-full sm:max-w-xs"
        >
          {projects.map((p) => (
            <optgroup key={p.id} label={p.name}>
              {environmentsFor(p.id, environments).map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </optgroup>
          ))}
        </Select>
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <Badge tone="green" dot><ShieldCheck size={11} /> AES-256-GCM</Badge>
          <Badge tone="blue">{rows.length} secrets</Badge>
          {project?.demo ? <SampleBadge /> : null}
        </div>
        <div className="flex-1" />
        <p className="text-[11px] text-muted sm:text-right pb-1">
          {env?.name} · {project?.name}
        </p>
      </GlassCard>

      {rows.length ? (
        <GlassCard className="overflow-hidden">
          <div className="scroll-x">
            <table className="data-table min-w-[860px]">
              <thead>
                <tr>
                  <th>Variable</th>
                  <th>Value</th>
                  <th>Fingerprint</th>
                  <th>Rotation</th>
                  <th>Updated</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((secret) => {
                  const rot = rotationState(secret)
                  const visible = revealed[secret.id]
                  return (
                    <tr key={secret.id}>
                      <td className="mono text-[12px] font-medium text-[color:var(--text)] whitespace-nowrap">
                        {secret.key}
                      </td>
                      <td className="max-w-[240px]">
                        {visible !== undefined ? (
                          <span className="mono text-[11.5px] break-all">{visible || '(empty)'}</span>
                        ) : (
                          <span className="secret-mask">••••••••••</span>
                        )}
                      </td>
                      <td className="mono text-[10.5px] text-muted whitespace-nowrap">
                        {shortFingerprint(secret.fingerprint)}
                      </td>
                      <td>
                        <Badge tone={rot.overdue ? 'red' : rot.dueSoon ? 'amber' : 'grey'}>
                          {rot.overdue ? `${Math.abs(rot.remaining)}d overdue` : `${rot.remaining}d left`}
                        </Badge>
                      </td>
                      <td className="text-[11.5px] whitespace-nowrap">{relativeTime(secret.updated_at)}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            className="icon-btn h-7 w-7"
                            aria-label={visible ? 'Hide value' : 'Reveal value'}
                            onClick={() => {
                              if (visible !== undefined) hide(secret.id)
                              else setConfirmReveal(secret)
                            }}
                          >
                            {visible !== undefined ? <EyeOff size={13} /> : <Eye size={13} />}
                          </button>
                          <button
                            type="button"
                            className="icon-btn h-7 w-7"
                            aria-label="Copy value"
                            onClick={() => copy(secret)}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn h-7 w-7 text-rose-300/80 hover:text-rose-300"
                            aria-label="Delete secret"
                            onClick={() => setDeleteTarget(secret)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      ) : (
        <EmptyState
          icon={KeyRound}
          title="This environment is empty"
          description="Import a .env file or add a single secret. Everything is encrypted before it is stored."
          action={<Button onClick={() => setImportOpen(true)}><FileUp size={15} /> Import .env</Button>}
        />
      )}

      <p className="text-[11px] text-muted mt-3.5 flex items-start gap-1.5">
        <Lock size={12} className="mt-0.5 shrink-0" />
        Revealed values hide automatically after 20 seconds. Plaintext secrets are never written to
        the server, logs or console.
      </p>

      <ImportEnvModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        environments={allEnvs}
        defaultEnvId={envId}
      />

      {/* Reveal confirmation */}
      <Modal
        open={Boolean(confirmReveal)}
        onClose={() => setConfirmReveal(null)}
        title="Reveal secret value?"
        subtitle="Decryption happens in this tab using your in-memory key."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmReveal(null)}>Cancel</Button>
            <Button onClick={() => doReveal(confirmReveal)}>
              <Eye size={15} /> Reveal locally
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-secondary leading-relaxed">
          <span className="mono text-[color:var(--text)] font-semibold">{confirmReveal?.key}</span> will be
          decrypted and shown on screen for 20 seconds. Make sure nobody else can see your display.
        </p>
      </Modal>

      {/* Add secret */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add encrypted secret"
        subtitle={env ? `Stored in ${env.name}` : ''}
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button onClick={addSecret} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
              Encrypt & save
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field
            label="Variable name"
            placeholder="JWT_SECRET"
            autoFocus
            value={form.key}
            onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })}
            className="mono"
          />
          <div>
            <label className="label" htmlFor="secret-value">Value</label>
            <textarea
              id="secret-value"
              className="field mono text-[12.5px]"
              rows={3}
              spellCheck={false}
              placeholder="Paste the secret value"
              value={form.value}
              onChange={(e) => setForm({ ...form, value: e.target.value })}
            />
          </div>
          <Field
            label="Rotation period (days)"
            type="number"
            min={1}
            max={365}
            value={form.rotationDays}
            onChange={(e) => setForm({ ...form, rotationDays: e.target.value })}
          />
          {error ? <p className="text-[12px] text-rose-400">{error}</p> : null}
        </div>
      </Modal>

      {/* Delete */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete secret?"
        subtitle="The encrypted value will be removed from this environment."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmDelete} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              Delete
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-secondary">
          Delete <span className="mono font-semibold text-[color:var(--text)]">{deleteTarget?.key}</span> from{' '}
          {env?.name}?
        </p>
      </Modal>
    </div>
  )
}
