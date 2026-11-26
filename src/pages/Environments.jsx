import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  FolderKanban,
  GitCompareArrows,
  Loader2,
  Network,
  Plus,
  Trash2,
  Upload,
  Vault,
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
import ImportEnvModal from '../components/ImportEnvModal.jsx'
import { compareEnv, secretsFor } from '../lib/insights.js'
import { relativeTime } from '../lib/format.js'

export default function Environments() {
  const {
    projects,
    environments,
    secrets,
    createEnvironment,
    deleteEnvironment,
  } = useWorkspace()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [projectId, setProjectId] = useState(params.get('project') || projects[0]?.id || '')
  const [createOpen, setCreateOpen] = useState(false)
  const [importEnvId, setImportEnvId] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!projects.length) return
    if (!projects.some((p) => p.id === projectId)) setProjectId(projects[0].id)
  }, [projects, projectId])

  useEffect(() => {
    if (params.get('new') === '1') {
      setCreateOpen(true)
      const next = new URLSearchParams(params)
      next.delete('new')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  const project = projects.find((p) => p.id === projectId)
  const envs = useMemo(
    () => environments.filter((e) => e.project_id === projectId),
    [environments, projectId],
  )

  const baseline = envs[0]
  const comparisons = useMemo(() => {
    if (!baseline) return {}
    return Object.fromEntries(
      envs.slice(1).map((env) => [
        env.id,
        compareEnv(secretsFor(baseline.id, secrets), secretsFor(env.id, secrets)).counts,
      ]),
    )
  }, [envs, baseline, secrets])

  async function submitCreate() {
    setError('')
    if (!name.trim()) return setError('Name the environment.')
    setBusy(true)
    try {
      await createEnvironment(projectId, name.trim())
      toast.success(`Environment "${name.trim()}" added.`)
      setName('')
      setCreateOpen(false)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function submitDelete() {
    setBusy(true)
    try {
      await deleteEnvironment(deleteTarget.id)
      toast.success(`Environment "${deleteTarget.name}" deleted.`)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!projects.length) {
    return (
      <div>
        <PageHeader title="Environments" subtitle="Manage Development, Staging, Production and custom environments." icon={Network} />
        <EmptyState
          icon={FolderKanban}
          title="No projects to hold environments"
          description="Create a project first, then add as many environments as your workflow needs."
          action={<Button onClick={() => navigate('/app/projects?new=1')}>Create project</Button>}
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="Environments"
        subtitle="Import, compare and synchronize configuration per environment."
        icon={Network}
        actions={
          <>
            <Button variant="ghost" onClick={() => navigate('/app/drift')}>
              <GitCompareArrows size={15} /> Compare
            </Button>
            <Button onClick={() => { setError(''); setCreateOpen(true) }}>
              <Plus size={15} /> New environment
            </Button>
          </>
        }
      />

      <div className="grid sm:grid-cols-[minmax(0,280px)_1fr] gap-3.5 items-start">
        <GlassCard className="p-3.5">
          <p className="text-[10.5px] uppercase tracking-wider text-muted font-bold px-1 mb-2">Project</p>
          <div className="space-y-1">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProjectId(p.id)}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors flex items-center gap-2 ${
                  p.id === projectId ? 'bg-indigo-500/15 border border-indigo-400/25' : 'hover:bg-white/5 border border-transparent'
                }`}
              >
                <FolderKanban size={15} className={p.id === projectId ? 'text-indigo-300' : 'text-muted'} />
                <span className="text-[12.5px] font-medium truncate flex-1">{p.name}</span>
                {p.demo ? <Badge tone="violet">sample</Badge> : null}
              </button>
            ))}
          </div>
        </GlassCard>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h2 className="text-[14px] font-bold">{project?.name}</h2>
            {project?.demo ? <SampleBadge /> : null}
            <span className="text-[11.5px] text-muted">{envs.length} environments</span>
          </div>

          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {envs.map((env, index) => {
              const count = secretsFor(env.id, secrets).length
              const cmp = comparisons[env.id]
              const status =
                !cmp || !baseline
                  ? null
                  : cmp.changed || cmp.missing
                    ? { tone: 'amber', label: `${cmp.changed + cmp.missing} differences vs ${baseline.name}` }
                    : { tone: 'green', label: `Matches ${baseline.name}` }

              return (
                <GlassCard key={env.id} hover className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[13.5px] font-bold truncate">{env.name}</h3>
                        {index === 0 ? <Badge tone="blue">baseline</Badge> : null}
                      </div>
                      <p className="text-[11px] text-muted mt-0.5">{relativeTime(env.created_at)}</p>
                    </div>
                    <button
                      type="button"
                      className="icon-btn h-8 w-8 text-rose-300/80 hover:text-rose-300"
                      onClick={() => setDeleteTarget(env)}
                      aria-label={`Delete ${env.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>

                  <div className="mt-3 flex items-end gap-3">
                    <div>
                      <p className="text-[9.5px] uppercase tracking-wider text-muted font-bold">Secrets</p>
                      <p className="text-xl font-extrabold tabular-nums">{count}</p>
                    </div>
                    <div className="flex-1 min-w-0 pb-1">
                      {status ? <Badge tone={status.tone} className="max-w-full">{status.label}</Badge> : (
                        <Badge tone="grey">No comparison yet</Badge>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t hairline flex items-center gap-2">
                    <Link
                      to={`/app/vault?env=${env.id}`}
                      className="text-[11.5px] text-indigo-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <Vault size={12} /> Vault
                    </Link>
                    <button
                      type="button"
                      className="text-[11.5px] text-muted hover:text-white inline-flex items-center gap-1"
                      onClick={() => setImportEnvId(env.id)}
                    >
                      <Upload size={12} /> Import
                    </button>
                    <button
                      type="button"
                      className="ml-auto text-[11.5px] text-muted hover:text-white inline-flex items-center gap-1"
                      onClick={() => navigate(`/app/drift?target=${env.id}`)}
                    >
                      Compare <ArrowRight size={11} />
                    </button>
                  </div>
                </GlassCard>
              )
            })}

            <button
              type="button"
              onClick={() => { setError(''); setCreateOpen(true) }}
              className="glass glass-hover p-4 min-h-[172px] grid place-items-center text-muted hover:text-white transition-colors"
            >
              <span className="flex flex-col items-center gap-2">
                <Plus size={20} />
                <span className="text-[12.5px] font-medium">Add environment</span>
              </span>
            </button>
          </div>
        </div>
      </div>

      <ImportEnvModal
        open={Boolean(importEnvId)}
        onClose={() => setImportEnvId('')}
        environments={envs}
        defaultEnvId={importEnvId}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New environment"
        subtitle={`Add an environment to ${project?.name || 'this project'}.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={submitCreate} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              Create environment
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="env-name">Environment name</label>
            <input
              id="env-name"
              className="field"
              autoFocus
              placeholder="Staging"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') submitCreate() }}
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['Development', 'Staging', 'Production', 'Preview'].map((preset) => (
              <button
                key={preset}
                type="button"
                className="badge badge-grey hover:border-indigo-400/40"
                onClick={() => setName(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
          {error ? <p className="text-[12px] text-rose-400">{error}</p> : null}
        </div>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete environment?"
        subtitle="Its encrypted secrets will be permanently removed."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="danger" onClick={submitDelete} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              Delete environment
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-secondary">
          Delete <span className="font-semibold text-[color:var(--text)]">{deleteTarget?.name}</span> and
          everything stored inside it?
        </p>
      </Modal>
    </div>
  )
}
