import { useMemo, useState } from 'react'
import { FileUp, Loader2, Lock, Upload, X } from 'lucide-react'
import { Button, Modal, Select } from './ui.jsx'
import { encryptValue, fingerprintValue, parseEnv } from '../lib/crypto.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useToast } from '../context/ToastContext.jsx'

export default function ImportEnvModal({ open, onClose, environments = [], defaultEnvId = '' }) {
  const { keys } = useAuth()
  const { saveSecrets, logEvent } = useWorkspace()
  const toast = useToast()

  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [envId, setEnvId] = useState(defaultEnvId || environments[0]?.id || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const parsed = useMemo(() => (text.trim() ? parseEnv(text) : []), [text])

  function reset() {
    setText('')
    setFileName('')
    setError('')
    setBusy(false)
  }

  function close() {
    reset()
    onClose()
  }

  async function onFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) {
      setError('That file is larger than 512 KB. Paste the relevant variables instead.')
      return
    }
    const content = await file.text()
    setFileName(file.name)
    setText(content)
    setError('')
  }

  async function doImport() {
    setError('')
    if (!envId) return setError('Choose a target environment.')
    if (!parsed.length) return setError('No variables were detected in that input.')

    setBusy(true)
    try {
      const encrypted = []
      for (const { key, value } of parsed) {
        const cipher = await encryptValue(keys.aesKey, value)
        const fingerprint = await fingerprintValue(keys.hmacKey, value)
        encrypted.push({
          key,
          ciphertext: cipher.ciphertext,
          iv: cipher.iv,
          alg: cipher.alg,
          fingerprint,
        })
      }
      await saveSecrets(envId, encrypted)
      const env = environments.find((e) => e.id === envId)
      await logEvent({
        type: 'environment.imported',
        message: `${parsed.length} variables imported into ${env?.name || 'environment'}`,
        severity: 'success',
        projectId: env?.project_id,
      })
      toast.success(
        `${parsed.length} secret${parsed.length === 1 ? '' : 's'} encrypted and stored in ${env?.name || 'environment'}.`,
      )
      reset()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import .env file"
      subtitle="Parsing and encryption happen locally in this browser tab."
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={close}>Cancel</Button>
          <Button onClick={doImport} disabled={busy || !parsed.length || !envId}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
            {busy ? 'Encrypting…' : `Encrypt & import${parsed.length ? ` ${parsed.length}` : ''}`}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <Select
            label="Target environment"
            value={envId}
            onChange={(e) => setEnvId(e.target.value)}
          >
            <option value="">Select environment…</option>
            {environments.map((env) => (
              <option key={env.id} value={env.id}>{env.name}</option>
            ))}
          </Select>

          <div>
            <span className="label">From file</span>
            <label className="field flex items-center gap-2 cursor-pointer text-[12.5px] text-secondary">
              <Upload size={15} className="text-muted" />
              <span className="truncate">{fileName || 'Choose a .env file'}</span>
              <input type="file" className="hidden" accept=".env,text/plain,.env.*" onChange={onFile} />
            </label>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="label mb-0" htmlFor="env-text">Or paste contents</label>
            {text ? (
              <button
                type="button"
                className="text-[11px] text-muted hover:text-white inline-flex items-center gap-1"
                onClick={() => { setText(''); setFileName('') }}
              >
                <X size={11} /> Clear
              </button>
            ) : null}
          </div>
          <textarea
            id="env-text"
            className="field mono text-[12.5px]"
            rows={7}
            spellCheck={false}
            placeholder={'DATABASE_URL=postgres://localhost/app\nJWT_SECRET=change-me\nPORT=3000'}
            value={text}
            onChange={(e) => { setText(e.target.value); setError('') }}
          />
        </div>

        {parsed.length ? (
          <div className="glass-soft p-3">
            <p className="text-[11px] uppercase tracking-wider text-muted font-bold mb-2">
              Detected {parsed.length} variable{parsed.length === 1 ? '' : 's'} · values masked
            </p>
            <div className="max-h-40 overflow-y-auto scroll-x">
              <table className="data-table">
                <tbody>
                  {parsed.map(({ key, value }) => (
                    <tr key={key}>
                      <td className="mono text-[11.5px] whitespace-nowrap">{key}</td>
                      <td className="text-[11.5px] text-muted">
                        {value ? '•'.repeat(Math.min(14, Math.max(4, value.length))) : '(empty)'}
                      </td>
                      <td className="text-[10.5px] text-muted whitespace-nowrap">
                        {value.length} chars
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {error ? <p className="text-[12px] text-rose-400">{error}</p> : null}

        <p className="text-[11px] text-muted leading-relaxed inline-flex items-start gap-1.5">
          <FileUp size={12} className="mt-0.5 shrink-0" />
          Only ciphertext and HMAC fingerprints are sent to the server. Existing variables with the
          same name are updated — others in the environment are kept.
        </p>
      </div>
    </Modal>
  )
}
