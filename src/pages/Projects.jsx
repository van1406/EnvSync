import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  FolderKanban,
  FolderPlus,
  Loader2,
  MoreVertical,
  Pencil,
  ShieldAlert,
  Trash2,
} from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import {
  Badge,
  Button,
  EmptyState,
  Field,
  GlassCard,
  Modal,
  PageHeader,
  ProgressBar,
  SampleBadge,
} from '../components/ui.jsx'
import { projectSummary } from '../lib/insights.js'
import { healthLabel, relativeTime } from '../lib/format.js'

export default function Projects() {
  const { projects, environments, secrets, logs, createProject, updateProject, deleteProject } =
    useWorkspace()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [modal, setModal] = useState(null) // {mode:'create'} | {mode:'edit', project} | {mode:'delete', project}
  const [form, setForm] = useState({ name: '', description: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (params.get('new') === '1') {
      setModal({ mode: 'create' })
      setForm({ name: '', description: '' })
      const next = new URLSearchParams(params)
      next.delete('new')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  function openCreate() {
    setError('')
    setForm({ name: '', description: '' })
    setModal({ mode: 'create' })
  }

  function openEdit(project) {
    setError('')
    setForm({ name: project.name, description: project.description || '' })
    setModal({ mode: 'edit', project })
  }

  async function submit() {
    setError('')
    if (!form.name.trim()) return setError('Give the project a name.')
    setBusy(true)
    try {
      if (modal.mode === 'create') {
        await createProject({ name: form.name.trim(), description: form.description.trim() })
        toast.success(`Project "${form.name.trim()}" created.`)
      } else {
        await updateProject(modal.project.id, {
          name: form.name.trim(),
          description: form.description.trim(),
        })
        toast.success('Project updated.')
      }
      setModal(null)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    setBusy(true)
    try {
      await deleteProject(modal.project.id)
      toast.success(`Project "${modal.project.name}" deleted.`)
      setModal(null)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Projects"
        subtitle="Each project holds its environments, encrypted secrets and schema."
        icon={FolderKanban}
        actions={
          <Button onClick={openCreate}>
            <FolderPlus size={15} /> New project
          </Button>
        }
      />

      {projects.length ? (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {projects.map((project) => {
            const summary = projectSummary(project.id, environments, secrets, logs)
            const health = healthLabel(summary.score)
            return (
              <GlassCard key={project.id} hover className="p-4 sm:p-5 flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="grid place-items-center h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/25 to-fuchsia-500/10 border border-white/10 text-indigo-200 shrink-0">
                      <FolderKanban size={18} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[14.5px] font-bold truncate">{project.name}</h3>
                      <p className="text-[11px] text-muted mt-0.5">
                        Created {relativeTime(project.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {project.demo ? <SampleBadge /> : null}
                    <div className="relative group">
                      <button type="button" className="icon-btn h-8 w-8" aria-label="Project actions">
                        <MoreVertical size={15} />
                      </button>
                      <div className="absolute right-0 top-9 w-40 glass-strong p-1.5 z-30 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:pointer-events-auto transition-opacity">
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/5 text-[12.5px]"
                          onClick={() => openEdit(project)}
                        >
                          <Pencil size={13} /> Edit details
                        </button>
                        <button
                          type="button"
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-rose-500/10 text-rose-300 text-[12.5px]"
                          onClick={() => setModal({ mode: 'delete', project })}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-[12px] text-secondary mt-3 leading-relaxed line-clamp-2 min-h-[34px]">
                  {project.description || 'No description yet.'}
                </p>

                <div className="mt-3.5">
                  <div className="flex items-center justify-between text-[11px] mb-1.5">
                    <span className="text-muted">Health</span>
                    <Badge tone={health.tone}>{summary.score} · {health.label}</Badge>
                  </div>
                  <ProgressBar
                    value={summary.score}
                    tone={summary.score >= 85 ? 'green' : summary.score >= 60 ? 'amber' : 'red'}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3.5">
                  {[
                    ['Envs', summary.environments.length],
                    ['Secrets', summary.totalSecrets],
                    ['Drift', summary.changed + summary.missing],
                  ].map(([label, value]) => (
                    <div key={label} className="glass-soft px-2.5 py-1.5">
                      <p className="text-[9.5px] uppercase tracking-wider text-muted font-bold">{label}</p>
                      <p className="text-[14px] font-bold mt-0.5 tabular-nums">{value}</p>
                    </div>
                  ))}
                </div>

                {(summary.stale || summary.mismatchedKeys) ? (
                  <p className="mt-3 text-[11px] text-amber-300 inline-flex items-center gap-1.5">
                    <ShieldAlert size={12} />
                    {summary.stale} rotation overdue · {summary.mismatchedKeys} fingerprint mismatches
                  </p>
                ) : null}

                <div className="mt-4 pt-3.5 border-t hairline flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="text-[12px] text-indigo-300 hover:text-white inline-flex items-center gap-1 transition-colors"
                    onClick={() => navigate(`/app/environments?project=${project.id}`)}
                  >
                    Manage environments <ArrowRight size={12} />
                  </button>
                  <Link
                    to="/app/drift"
                    className="text-[12px] text-muted hover:text-white transition-colors"
                  >
                    Compare
                  </Link>
                </div>
              </GlassCard>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project to start storing encrypted environment configurations, or load the sample workspace from the dashboard."
          action={<Button onClick={openCreate}><FolderPlus size={15} /> Create project</Button>}
        />
      )}

      <Modal
        open={modal?.mode === 'create' || modal?.mode === 'edit'}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'Edit project' : 'Create project'}
        subtitle="Projects group environments, secrets and a validation schema."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button onClick={submit} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : null}
              {modal?.mode === 'edit' ? 'Save changes' : 'Create project'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <Field
            label="Project name"
            placeholder="Payment Microservice"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoFocus
          />
          <div>
            <label className="label" htmlFor="project-description">Description</label>
            <textarea
              id="project-description"
              className="field"
              rows={3}
              placeholder="What does this service do?"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          {error ? <p className="text-[12px] text-rose-400">{error}</p> : null}
        </div>
      </Modal>

      <Modal
        open={modal?.mode === 'delete'}
        onClose={() => setModal(null)}
        title="Delete project?"
        subtitle="This permanently removes its environments, encrypted secrets and schema."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModal(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmDelete} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
              Delete permanently
            </Button>
          </>
        }
      >
        <p className="text-[13px] text-secondary leading-relaxed">
          You are about to delete <span className="font-semibold text-[color:var(--text)]">{modal?.project?.name}</span>.
          This cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
