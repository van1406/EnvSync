import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileUp,
  FolderPlus,
  GitCompareArrows,
  KeyRound,
  Layers,
  Loader2,
  Radar,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Vault,
} from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { Badge, Button, GlassCard, PageHeader, ProgressBar, SectionTitle, StatCard } from '../components/ui.jsx'
import { driftSeries, workspaceAnalytics } from '../lib/insights.js'
import { formatDate, healthLabel, relativeTime, severityTone } from '../lib/format.js'

const QUICK_ACTIONS = [
  { label: 'Create Project', icon: FolderPlus, to: '/app/projects?new=1' },
  { label: 'Import .env', icon: FileUp, to: '/app/vault?import=1' },
  { label: 'Compare Environments', icon: GitCompareArrows, to: '/app/drift' },
  { label: 'Scan Repository', icon: ScanSearch, to: '/app/leaks' },
  { label: 'Validate Schema', icon: ShieldCheck, to: '/app/schema' },
]

export default function Dashboard() {
  const { user } = useAuth()
  const { projects, environments, secrets, logs, loadDemo, demoLoaded, loading } = useWorkspace()
  const { isDark } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()
  const [demoBusy, setDemoBusy] = useState(false)

  const analytics = useMemo(
    () => workspaceAnalytics({ projects, environments, secrets, logs }),
    [projects, environments, secrets, logs],
  )
  const series = useMemo(() => driftSeries(logs), [logs])
  const health = healthLabel(analytics.health)

  const recentLogs = logs.slice(0, 7)

  async function onLoadDemo() {
    setDemoBusy(true)
    try {
      await loadDemo()
      toast.success('Sample Payment Microservice workspace loaded (encrypted in memory).')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setDemoBusy(false)
    }
  }

  const greeting =
    new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening'

  return (
    <div>
      <PageHeader
        title={`${greeting}, ${user?.username || 'developer'}`}
        subtitle="Your configurations, drift and exposure at a glance."
        icon={ShieldCheck}
        actions={
          <>
            {!demoLoaded ? (
              <Button variant="ghost" onClick={onLoadDemo} disabled={demoBusy}>
                {demoBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                Load demo workspace
              </Button>
            ) : (
              <Badge tone="violet" dot>Demo workspace active</Badge>
            )}
            <Button onClick={() => navigate('/app/projects?new=1')}>
              <FolderPlus size={15} /> New project
            </Button>
          </>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        <StatCard label="Total Projects" value={analytics.projects} icon={Layers} tone="violet" sub={`${analytics.environments} environments`} />
        <StatCard label="Encrypted Secrets" value={analytics.secrets} icon={Vault} tone="cyan" sub={`${analytics.variables} unique variables`} />
        <StatCard label="Drift Alerts" value={analytics.driftAlerts} icon={Radar} tone="amber" sub="Missing or changed values" />
        <StatCard label="Security Issues" value={analytics.leakFindings + analytics.staleSecrets} icon={ShieldAlert} tone="rose" sub={`${analytics.staleSecrets} rotation overdue`} />
        <StatCard label="Health Score" value={analytics.health} icon={ShieldCheck} tone="emerald" sub={health.label} className="col-span-2 lg:col-span-1" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Chart */}
        <GlassCard className="p-4 sm:p-5 lg:col-span-2">
          <SectionTitle
            title="Drift detection overview"
            description="Security events recorded over the last 7 days."
            action={<Badge tone="blue">Live from activity logs</Badge>}
          />
          <div className="h-[248px] -ml-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="driftFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fbbf24" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#fbbf24" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="leakFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb7185" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#fb7185" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? 'rgba(255,255,255,.07)' : 'rgba(30,41,90,.1)'} vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: isDark ? '#8b93b8' : '#6b7495' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: isDark ? '#8b93b8' : '#6b7495' }} axisLine={false} tickLine={false} width={38} />
                <Tooltip
                  contentStyle={{
                    background: isDark ? '#0b0e20' : '#ffffff',
                    border: `1px solid ${isDark ? 'rgba(255,255,255,.12)' : 'rgba(30,41,90,.12)'}`,
                    borderRadius: 12,
                    fontSize: 12,
                    color: isDark ? '#f4f6ff' : '#101532',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area type="monotone" dataKey="drift" name="Drift" stroke="#fbbf24" strokeWidth={2} fill="url(#driftFill)" />
                <Area type="monotone" dataKey="leaks" name="Leaks" stroke="#fb7185" strokeWidth={2} fill="url(#leakFill)" />
                <Area type="monotone" dataKey="validations" name="Validations" stroke="#60a5fa" strokeWidth={2} fillOpacity={0} strokeDasharray="4 3" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </GlassCard>

        {/* Health */}
        <GlassCard className="p-4 sm:p-5">
          <SectionTitle title="Environment health" description="Per project, based on live checks." />
          {analytics.summaries.length ? (
            <div className="space-y-3.5 max-h-[250px] overflow-y-auto pr-1">
              {analytics.summaries.map((s) => {
                const project = projects.find((p) => p.id === s.project)
                const label = healthLabel(s.score)
                return (
                  <div key={s.project}>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="text-[12.5px] font-semibold truncate">
                        {project?.name || 'Project'}
                        {project?.demo ? <span className="ml-1.5 text-[10px] text-violet-300">sample</span> : null}
                      </p>
                      <Badge tone={label.tone}>{label.label}</Badge>
                    </div>
                    <ProgressBar value={s.score} tone={s.score >= 85 ? 'green' : s.score >= 60 ? 'amber' : 'red'} />
                    <p className="text-[11px] text-muted mt-1">
                      {s.environments.length} env · {s.changed} changed · {s.missing} missing
                    </p>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-[12.5px] text-secondary">No projects yet.</p>
              <p className="text-[11.5px] text-muted mt-1">Create one or load the sample workspace.</p>
              <Button variant="ghost" className="mt-3" onClick={onLoadDemo} disabled={demoBusy}>
                <Sparkles size={14} /> Load demo
              </Button>
            </div>
          )}

          <div className="mt-4 pt-3.5 border-t hairline">
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="text-secondary">Development</span>
              <Badge tone={analytics.health >= 85 ? 'green' : 'amber'}>
                {analytics.health >= 85 ? 'Healthy' : 'Needs attention'}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-[12px] mb-2">
              <span className="text-secondary">Staging</span>
              <Badge tone={analytics.driftAlerts > 2 ? 'amber' : 'green'}>
                {analytics.driftAlerts > 2 ? 'Drift detected' : 'Matched'}
              </Badge>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="text-secondary">Production</span>
              <Badge tone={analytics.mismatchedKeys ? 'red' : 'green'}>
                {analytics.mismatchedKeys ? `${analytics.mismatchedKeys} fingerprint alerts` : 'Verified'}
              </Badge>
            </div>
          </div>
        </GlassCard>
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        {/* Security events */}
        <GlassCard className="p-4 sm:p-5 lg:col-span-2">
          <SectionTitle
            title="Security events"
            description="Newest first. Secret values are never logged."
            action={
              <Link to="/app/logs" className="text-[11.5px] text-indigo-300 hover:text-white inline-flex items-center gap-1">
                View all <ArrowUpRight size={12} />
              </Link>
            }
          />
          {recentLogs.length ? (
            <ul className="divide-y" style={{ borderColor: 'var(--border)' }}>
              {recentLogs.map((log) => (
                <li key={log.id} className="py-2.5 flex items-start gap-3">
                  <span className={`mt-1 h-1.5 w-1.5 rounded-full shrink-0 ${log.severity === 'critical' ? 'bg-rose-400' : log.severity === 'warning' ? 'bg-amber-400' : log.severity === 'success' ? 'bg-emerald-400' : 'bg-sky-400'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] leading-snug">{log.message}</p>
                    <p className="text-[10.5px] text-muted mt-0.5">
                      {log.type} · {relativeTime(log.created_at)}
                    </p>
                  </div>
                  <Badge tone={severityTone(log.severity)} className="shrink-0">{log.severity}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-muted py-8 text-center">
              Events appear here as you import, compare and validate configurations.
            </p>
          )}
        </GlassCard>

        {/* Quick actions */}
        <GlassCard className="p-4 sm:p-5">
          <SectionTitle title="Quick actions" description="Jump straight into a workflow." />
          <div className="space-y-2">
            {QUICK_ACTIONS.map(({ label, icon: Icon, to }) => (
              <Link
                key={label}
                to={to}
                className="flex items-center gap-3 px-3 py-2.5 rounded-xl border hairline hover:bg-white/5 transition-colors group"
              >
                <span className="grid place-items-center h-8 w-8 rounded-lg bg-indigo-500/12 border border-indigo-400/20 text-indigo-300">
                  <Icon size={15} />
                </span>
                <span className="text-[12.5px] font-medium flex-1">{label}</span>
                <ArrowUpRight size={14} className="text-muted group-hover:text-white transition-colors" />
              </Link>
            ))}
          </div>

          <div className="mt-4 pt-3.5 border-t hairline">
            <div className="flex items-center gap-2 text-[11.5px] text-secondary">
              <KeyRound size={13} className="text-emerald-300" />
              {loading ? 'Syncing workspace…' : 'AES-256-GCM · HMAC-SHA-256'}
            </div>
            <p className="text-[10.5px] text-muted mt-1.5 leading-relaxed">
              {demoLoaded
                ? 'Sample data is labelled and kept in memory only.'
                : 'Load the demo workspace to explore drift detection instantly.'}
            </p>
          </div>
        </GlassCard>
      </div>

      {/* Demo callout */}
      {!demoLoaded ? (
        <GlassCard className="mt-4 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div className="flex items-start gap-3">
            <span className="grid place-items-center h-10 w-10 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/25 text-fuchsia-300 shrink-0">
              <Radar size={18} />
            </span>
            <div>
              <p className="text-[13px] font-semibold">Try the Payment Microservice demo</p>
              <p className="text-[12px] text-secondary mt-0.5 leading-relaxed">
                Development, Staging and Production with intentional drift and fingerprint mismatches.
              </p>
            </div>
          </div>
          <Button variant="ghost" onClick={onLoadDemo} disabled={demoBusy}>
            {demoBusy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
            Load sample data
          </Button>
        </GlassCard>
      ) : null}

      <p className="text-[10.5px] text-muted mt-4 flex items-center gap-1.5">
        <AlertTriangle size={11} /> Dashboard analytics are computed from your workspace. Sample data is always labelled.
      </p>
    </div>
  )
}
