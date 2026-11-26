import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Fingerprint as FingerprintIcon,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { Badge, Button, EmptyState, GlassCard, PageHeader, SampleBadge, Select } from '../components/ui.jsx'
import { fingerprintGroups, secretsFor } from '../lib/insights.js'
import { relativeTime } from '../lib/format.js'

export default function Fingerprint() {
  const { projects, environments, secrets } = useWorkspace()
  const [projectId, setProjectId] = useState(projects[0]?.id || '')
  const project = projects.find((p) => p.id === projectId)

  const groups = useMemo(
    () => (project ? fingerprintGroups(project.id, environments, secrets) : []),
    [project, environments, secrets],
  )

  const mismatches = groups.filter((g) => !g.consistent)

  return (
    <div>
      <PageHeader
        title="Secret Fingerprint Verification"
        subtitle="HMAC-SHA-256 fingerprints prove values match — without transmitting them."
        icon={FingerprintIcon}
        actions={<Badge tone="violet" dot>Separate comparison key</Badge>}
      />

      <GlassCard className="p-3.5 sm:p-4 mb-4 flex flex-col sm:flex-row sm:items-end gap-3">
        <Select
          label="Project"
          value={projectId}
          onChange={(e) => setProjectId(e.target.value)}
          className="w-full sm:max-w-xs"
        >
          {projects.length ? (
            projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}{p.demo ? ' (sample)' : ''}</option>
            ))
          ) : (
            <option value="">No projects</option>
          )}
        </Select>
        <div className="flex flex-wrap items-center gap-2 pb-1">
          <Badge tone={mismatches.length ? 'red' : 'green'}>
            {mismatches.length} mismatch{mismatches.length === 1 ? '' : 'es'}
          </Badge>
          <Badge tone="grey">{groups.length} variables checked</Badge>
          {project?.demo ? <SampleBadge /> : null}
        </div>
      </GlassCard>

      {!project ? (
        <EmptyState
          icon={FingerprintIcon}
          title="No project selected"
          description="Create a project and add secrets to compare fingerprints across environments."
        />
      ) : groups.length ? (
        <div className="space-y-3">
          {groups.map((group) => {
            const latest = group.present
              .map((p) => p.secret.updated_at)
              .filter(Boolean)
              .sort()
              .at(-1)
            return (
              <GlassCard key={group.key} className="p-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className={`grid place-items-center h-9 w-9 rounded-xl border shrink-0 ${
                        group.consistent
                          ? 'bg-emerald-400/10 border-emerald-400/25 text-emerald-300'
                          : 'bg-rose-500/10 border-rose-400/25 text-rose-300'
                      }`}
                    >
                      {group.consistent ? <CheckCircle2 size={17} /> : <ShieldAlert size={17} />}
                    </span>
                    <div className="min-w-0">
                      <p className="mono text-[12.5px] font-semibold truncate">{group.key}</p>
                      <p className="text-[11.5px] text-secondary mt-0.5 leading-snug">
                        {group.consistent
                          ? `Identical fingerprint across ${group.populated} environment${group.populated === 1 ? '' : 's'}.`
                          : `Secret mismatch detected. The value differs between ${group.present
                              .map((p) => p.env.name)
                              .join(' and ')}.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 sm:pl-3">
                    <Badge tone={group.consistent ? 'green' : 'red'}>
                      {group.consistent ? 'MATCHED' : 'MISMATCH'}
                    </Badge>
                    <span className="text-[10.5px] text-muted">Updated {relativeTime(latest)}</span>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-2 mt-3">
                  {group.envs.map((env) => {
                    const secret = secretsFor(env.id, secrets).find((s) => s.key === group.key)
                    return (
                      <div key={env.id} className="glass-soft px-3 py-2 flex items-center justify-between gap-2">
                        <span className="text-[11.5px] text-secondary truncate">{env.name}</span>
                        {secret ? (
                          <Badge tone={group.consistent ? 'green' : 'amber'}>
                            {secret.fingerprint ? `${secret.fingerprint.slice(0, 4)}…${secret.fingerprint.slice(-4)}` : 'no fp'}
                          </Badge>
                        ) : (
                          <Badge tone="grey">absent</Badge>
                        )}
                      </div>
                    )
                  })}
                </div>

                {!group.consistent ? (
                  <div className="mt-3 pt-3 border-t hairline flex flex-col sm:flex-row sm:items-center gap-2 justify-between">
                    <p className="text-[11.5px] text-amber-300/90 inline-flex items-start gap-1.5">
                      <ShieldCheck size={12} className="mt-0.5 shrink-0" />
                      Recommended: confirm the intended value, then rotate or sync the affected environments.
                    </p>
                    <Button variant="ghost" className="h-8 text-[12px] shrink-0" onClick={() => (window.location.href = '/app/drift')}>
                      Resolve in Drift Detection
                    </Button>
                  </div>
                ) : null}
              </GlassCard>
            )
          })}
        </div>
      ) : (
        <EmptyState
          icon={FingerprintIcon}
          title="No fingerprints yet"
          description="Import secrets into at least two environments to verify them against each other."
        />
      )}

      <p className="text-[11px] text-muted mt-4 leading-relaxed">
        Fingerprints are keyed HMAC-SHA-256 digests computed in your browser with a comparison key
        derived separately from the encryption key. Only digests are stored — a fingerprint cannot
        be reversed or used to decrypt a value.
      </p>
    </div>
  )
}
