import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Loader2,
  ListChecks,
  Play,
  RotateCcw,
  Save,
  XCircle,
} from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import {
  Badge,
  Button,
  EmptyState,
  GlassCard,
  PageHeader,
  SampleBadge,
  Select,
} from '../components/ui.jsx'
import { decryptValue } from '../lib/crypto.js'
import { environmentsFor, secretsFor } from '../lib/insights.js'

const EXAMPLE = {
  DATABASE_URL: { type: 'string', required: true },
  JWT_SECRET: { type: 'string', required: true },
  PORT: { type: 'number', required: true },
  DEBUG: { type: 'boolean', required: false },
}

function inferType(value) {
  if (value === 'true' || value === 'false') return 'boolean'
  if (value !== '' && !Number.isNaN(Number(value)) && !/\s/.test(value)) return 'number'
  return 'string'
}

function validate(schema, values) {
  const errors = []
  const warnings = []
  const passes = []

  for (const [key, rule] of Object.entries(schema)) {
    const spec = typeof rule === 'string' ? { type: rule } : rule || {}
    const required = spec.required !== false && spec.type !== undefined
    const present = Object.prototype.hasOwnProperty.call(values, key)
    const value = present ? values[key] : undefined

    if (!present) {
      if (required) errors.push({ key, message: `${key} is required but missing.` })
      else warnings.push({ key, message: `${key} is optional and not set.` })
      continue
    }

    if (value === '') {
      if (required) errors.push({ key, message: `${key} is required but empty.` })
      else warnings.push({ key, message: `${key} is empty.` })
      continue
    }

    const resolved = spec.type || 'string'
    const actual = inferType(value)

    if (resolved === 'number' && actual !== 'number') {
      errors.push({ key, message: `${key} should be a number but looks like ${actual}.` })
    } else if (resolved === 'boolean' && actual !== 'boolean') {
      errors.push({ key, message: `${key} should be true/false but looks like ${actual}.` })
    } else if (resolved === 'string' && actual === 'boolean' && value !== 'true' && value !== 'false') {
      errors.push({ key, message: `${key} is not a valid string.` })
    } else if (spec.enum && !spec.enum.includes(value)) {
      errors.push({ key, message: `${key} must be one of: ${spec.enum.join(', ')}.` })
    } else if (spec.pattern) {
      try {
        if (!new RegExp(spec.pattern).test(value)) {
          errors.push({ key, message: `${key} does not match the required pattern.` })
        } else {
          passes.push({ key, message: `${key} matched the pattern.` })
        }
      } catch {
        warnings.push({ key, message: `${key} has an invalid pattern in the schema.` })
      }
    } else {
      passes.push({ key, message: `${key} is valid (${resolved}).` })
    }
  }

  for (const key of Object.keys(values)) {
    if (!Object.prototype.hasOwnProperty.call(schema, key)) {
      warnings.push({ key, message: `${key} is defined in the environment but not in the schema.` })
    }
  }

  return { errors, warnings, passes }
}

export default function SchemaValidator() {
  const { projects, environments, secrets, schemas, saveSchema, logEvent } = useWorkspace()
  const { keys } = useAuth()
  const toast = useToast()

  const [projectId, setProjectId] = useState(projects[0]?.id || '')
  const project = projects.find((p) => p.id === projectId)
  const envs = useMemo(() => environmentsFor(projectId, environments), [projectId, environments])
  const [envId, setEnvId] = useState('')

  const stored = useMemo(() => {
    const row = schemas.find((s) => s.project_id === projectId)
    if (!row) return null
    try {
      return JSON.parse(row.json)
    } catch {
      return null
    }
  }, [schemas, projectId])

  const [text, setText] = useState('')
  const [dirty, setDirty] = useState(false)
  const [report, setReport] = useState(null)
  const [busy, setBusy] = useState(false)
  const [parseError, setParseError] = useState('')

  useEffect(() => {
    if (!projects.length) return
    if (!projects.some((p) => p.id === projectId)) setProjectId(projects[0].id)
  }, [projects, projectId])

  useEffect(() => {
    setText(stored ? JSON.stringify(stored, null, 2) : JSON.stringify(EXAMPLE, null, 2))
    setDirty(false)
    setReport(null)
    setParseError('')
  }, [projectId, stored]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!envs.length) {
      setEnvId('')
      return
    }
    if (!envs.some((e) => e.id === envId)) setEnvId(envs[0].id)
  }, [envs, envId])

  function parsedSchema() {
    try {
      const obj = JSON.parse(text)
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        throw new Error('Schema must be a JSON object keyed by variable name.')
      }
      setParseError('')
      return obj
    } catch (err) {
      setParseError(err.message)
      return null
    }
  }

  async function save() {
    const schema = parsedSchema()
    if (!schema) return
    setBusy(true)
    try {
      await saveSchema(projectId, schema)
      toast.success('Schema saved to the project.')
      setDirty(false)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function runValidation() {
    const schema = parsedSchema()
    if (!schema || !envId) return
    setBusy(true)
    try {
      const rows = secretsFor(envId, secrets)
      const values = {}
      for (const secret of rows) {
        values[secret.key] = await decryptValue(keys.aesKey, secret.ciphertext, secret.iv)
      }
      const result = validate(schema, values)
      setReport(result)
      const env = envs.find((e) => e.id === envId)
      await logEvent({
        type: 'schema.validated',
        message: `Schema validation on ${env?.name}: ${result.errors.length} error(s), ${result.warnings.length} warning(s)`,
        severity: result.errors.length ? 'warning' : 'success',
        projectId,
      })
      if (result.errors.length) toast.warning(`${result.errors.length} validation error(s) found in ${env?.name}.`)
      else toast.success(`${env?.name} matches the schema.`)
    } catch {
      toast.error('Validation needs the vault unlocked and secrets encrypted with this password.')
    } finally {
      setBusy(false)
    }
  }

  function exportSchema() {
    const schema = parsedSchema()
    if (!schema) return
    const blob = new Blob([JSON.stringify(schema, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${(project?.name || 'envsync').toLowerCase().replace(/\s+/g, '-')}-schema.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1500)
  }

  if (!projects.length) {
    return (
      <div>
        <PageHeader title="Schema Validator" subtitle="Validate every environment against one contract." icon={ListChecks} />
        <EmptyState
          icon={FileJson}
          title="No projects yet"
          description="Create a project to define a configuration schema and validate its environments."
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Schema Validator"
        subtitle="Define required variables and types; validate each environment locally."
        icon={ListChecks}
        actions={
          <>
            <Button variant="ghost" onClick={() => { setText(JSON.stringify(EXAMPLE, null, 2)); setDirty(true); setReport(null) }}>
              <RotateCcw size={15} /> Load example
            </Button>
            <Button variant="ghost" onClick={exportSchema}>
              <Download size={15} /> Export JSON
            </Button>
            <Button onClick={save} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save schema
            </Button>
          </>
        }
      />

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        <GlassCard className="p-4">
          <div className="flex flex-wrap items-center gap-2 justify-between mb-2.5">
            <Select label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)} className="min-w-[180px] flex-1">
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}{p.demo ? ' (sample)' : ''}</option>
              ))}
            </Select>
            {project?.demo ? <div className="pt-5"><SampleBadge /></div> : null}
          </div>

          <div className="flex items-center justify-between mb-1.5">
            <label className="label mb-0" htmlFor="schema-json">Schema (JSON)</label>
            {dirty ? <Badge tone="amber">Unsaved changes</Badge> : stored ? <Badge tone="green">Saved</Badge> : <Badge tone="grey">Not saved</Badge>}
          </div>
          <textarea
            id="schema-json"
            className="field mono text-[12px] leading-relaxed"
            rows={16}
            spellCheck={false}
            value={text}
            onChange={(e) => { setText(e.target.value); setDirty(true); setParseError(''); setReport(null) }}
          />
          {parseError ? (
            <p className="text-[11.5px] text-rose-400 mt-2 inline-flex items-start gap-1.5">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" /> {parseError}
            </p>
          ) : (
            <p className="text-[10.5px] text-muted mt-2 leading-relaxed">
              Keys are variable names. Use {'{ "type": "string|number|boolean", "required": true }'} and optionally
              {' '}<span className="mono">enum</span> or <span className="mono">pattern</span>.
            </p>
          )}
        </GlassCard>

        <div className="space-y-3">
          <GlassCard className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-2.5">
              <Select label="Validate environment" value={envId} onChange={(e) => { setEnvId(e.target.value); setReport(null) }} className="flex-1">
                {envs.length ? envs.map((e) => <option key={e.id} value={e.id}>{e.name}</option>) : <option value="">No environments</option>}
              </Select>
              <Button onClick={runValidation} disabled={busy || !envId} className="sm:mb-0">
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Play size={15} />}
                Validate
              </Button>
            </div>
            <p className="text-[10.5px] text-muted mt-2 leading-relaxed">
              Validation decrypts this environment's values in the browser. Only the pass/fail summary
              is written to the activity log.
            </p>
          </GlassCard>

          {report ? (
            <GlassCard className="p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted font-bold">Validation status</p>
                  <p className="text-[14px] font-bold mt-0.5">
                    {report.errors.length ? 'Configuration invalid' : 'Configuration valid'}
                  </p>
                </div>
                <Badge tone={report.errors.length ? 'red' : 'green'} dot>
                  {report.errors.length} errors · {report.warnings.length} warnings
                </Badge>
              </div>

              <div className="grid grid-cols-3 gap-2 mb-3">
                {[
                  ['Errors', report.errors.length, 'red'],
                  ['Warnings', report.warnings.length, 'amber'],
                  ['Passed', report.passes.length, 'green'],
                ].map(([label, value, tone]) => (
                  <div key={label} className="glass-soft px-3 py-2">
                    <p className="text-[9.5px] uppercase tracking-wider text-muted font-bold">{label}</p>
                    <p className={`text-lg font-extrabold mt-0.5 ${
                      tone === 'red' ? 'text-rose-300' : tone === 'amber' ? 'text-amber-300' : 'text-emerald-300'
                    }`}>{value}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                {report.errors.map((e) => (
                  <div key={`e-${e.key}`} className="flex items-start gap-2 text-[11.5px]">
                    <XCircle size={13} className="text-rose-400 mt-0.5 shrink-0" />
                    <span className="text-secondary leading-snug">{e.message}</span>
                  </div>
                ))}
                {report.warnings.map((w) => (
                  <div key={`w-${w.key}-${w.message}`} className="flex items-start gap-2 text-[11.5px]">
                    <AlertTriangle size={13} className="text-amber-400 mt-0.5 shrink-0" />
                    <span className="text-secondary leading-snug">{w.message}</span>
                  </div>
                ))}
                {report.passes.map((p) => (
                  <div key={`p-${p.key}`} className="flex items-start gap-2 text-[11.5px]">
                    <CheckCircle2 size={13} className="text-emerald-400 mt-0.5 shrink-0" />
                    <span className="text-muted leading-snug">{p.message}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          ) : (
            <GlassCard className="p-5 text-center">
              <span className="mx-auto grid place-items-center h-11 w-11 rounded-xl bg-indigo-500/12 border border-indigo-400/20 text-indigo-300 mb-3">
                <ListChecks size={19} />
              </span>
              <p className="text-[13px] font-semibold">Nothing validated yet</p>
              <p className="text-[11.5px] text-secondary mt-1 leading-relaxed">
                Pick an environment and run the validator to see missing variables and type errors.
              </p>
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  )
}
