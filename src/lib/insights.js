import { daysBetween, healthScore } from './format.js'

export function environmentsFor(projectId, environments) {
  return environments.filter((e) => e.project_id === projectId)
}

export function secretsFor(environmentId, secrets) {
  return secrets.filter((s) => s.environment_id === environmentId)
}

/** Union of variable names across the given environments. */
export function unionKeys(envs, secrets) {
  const keys = new Set()
  for (const env of envs) {
    for (const s of secretsFor(env.id, secrets)) keys.add(s.key)
  }
  return [...keys].sort((a, b) => a.localeCompare(b))
}

/** Build one row per variable with presence + fingerprint per environment. */
export function buildMatrix(envs, secrets) {
  const keys = unionKeys(envs, secrets)
  return keys.map((key) => {
    const cells = {}
    for (const env of envs) {
      const found = secretsFor(env.id, secrets).find((s) => s.key === key)
      cells[env.id] = found || null
    }
    return { key, cells }
  })
}

export const DRIFT_STATUS = {
  matched: { label: 'Matched', tone: 'green', color: '#34d399' },
  changed: { label: 'Changed', tone: 'amber', color: '#fbbf24' },
  missing: { label: 'Missing', tone: 'red', color: '#fb7185' },
  new: { label: 'Newly added', tone: 'blue', color: '#60a5fa' },
}

/**
 * Compare source -> target.
 *  - new: exists only in source
 *  - missing: exists only in target
 *  - changed: both present, HMAC fingerprints differ
 *  - matched: both present, fingerprints equal
 */
export function compareEnv(sourceSecrets, targetSecrets) {
  const sourceMap = new Map(sourceSecrets.map((s) => [s.key, s]))
  const targetMap = new Map(targetSecrets.map((s) => [s.key, s]))
  const keys = [...new Set([...sourceMap.keys(), ...targetMap.keys()])].sort()

  const rows = keys.map((key) => {
    const source = sourceMap.get(key) || null
    const target = targetMap.get(key) || null
    let status = 'matched'
    if (source && !target) status = 'new'
    else if (!source && target) status = 'missing'
    else if (source && target) {
      const a = source.fingerprint
      const b = target.fingerprint
      status = a && b && a === b ? 'matched' : 'changed'
    }
    return { key, source, target, status }
  })

  const counts = rows.reduce(
    (acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1
      return acc
    },
    { matched: 0, changed: 0, missing: 0, new: 0 },
  )
  return { rows, counts, total: rows.length }
}

/** Rotation state for a single secret row. */
export function rotationState(secret, now = Date.now()) {
  const reference = secret.rotated_at || secret.updated_at
  const age = daysBetween(reference, now)
  const period = secret.rotation_days || 30
  const remaining = period - age
  return {
    age,
    period,
    remaining,
    overdue: remaining < 0,
    dueSoon: remaining >= 0 && remaining <= 5,
  }
}

/** Keys whose fingerprints differ across environments of one project. */
export function fingerprintGroups(projectId, environments, secrets) {
  const envs = environmentsFor(projectId, environments)
  const envIds = new Set(envs.map((e) => e.id))
  const scoped = secrets.filter((s) => envIds.has(s.environment_id))
  const matrix = buildMatrix(envs, scoped)

  return matrix
    .map(({ key, cells }) => {
      const present = envs
        .map((env) => ({ env, secret: cells[env.id] }))
        .filter((x) => x.secret)
      const distinct = new Set(present.map((x) => x.secret.fingerprint || 'none'))
      return {
        key,
        envs,
        present,
        consistent: distinct.size <= 1,
        populated: present.length,
      }
    })
    .filter((g) => g.populated > 0)
}

/** Project-level security summary used by dashboard, projects and health rings. */
export function projectSummary(projectId, environments, secrets, logs = []) {
  const envs = environmentsFor(projectId, environments)
  const envIds = new Set(envs.map((e) => e.id))
  const scoped = secrets.filter((s) => envIds.has(s.environment_id))

  let changed = 0
  let missing = 0
  if (envs.length >= 2) {
    const base = secretsFor(envs[0].id, scoped)
    for (const env of envs.slice(1)) {
      const cmp = compareEnv(base, secretsFor(env.id, scoped))
      changed += cmp.counts.changed
      missing += cmp.counts.missing
    }
  }

  const stale = scoped.filter((s) => rotationState(s).overdue).length
  const mismatchedKeys = fingerprintGroups(projectId, environments, scoped).filter(
    (g) => !g.consistent,
  ).length

  const leakLogs = logs.filter(
    (l) => l.project_id === projectId && /leak/i.test(l.type),
  ).length

  const score = healthScore({
    drift: changed,
    missing,
    stale,
    leaks: Math.min(leakLogs, 3),
  })

  return {
    project: projectId,
    environments: envs,
    secrets: scoped,
    changed,
    missing,
    stale,
    mismatchedKeys,
    score,
    totalSecrets: scoped.length,
    variables: new Set(scoped.map((s) => s.key)).size,
  }
}

/** Aggregate workspace analytics for the dashboard. */
export function workspaceAnalytics({ projects, environments, secrets, logs }) {
  const summaries = projects.map((p) => projectSummary(p.id, environments, secrets, logs))
  const scored = summaries.length
    ? Math.round(summaries.reduce((sum, s) => sum + s.score, 0) / summaries.length)
    : 100

  return {
    projects: projects.length,
    environments: environments.length,
    secrets: secrets.length,
    variables: new Set(secrets.map((s) => s.key)).size,
    driftAlerts: summaries.reduce((n, s) => n + s.changed + s.missing, 0),
    staleSecrets: summaries.reduce((n, s) => n + s.stale, 0),
    mismatchedKeys: summaries.reduce((n, s) => n + s.mismatchedKeys, 0),
    leakFindings: logs.filter((l) => /leak/i.test(l.type)).length,
    health: scored,
    summaries,
  }
}

/** Last 7 days of drift/leak/validation events for the dashboard chart. */
export function driftSeries(logs, days = 7) {
  const buckets = []
  const now = new Date()
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now)
    d.setDate(now.getDate() - i)
    d.setHours(0, 0, 0, 0)
    buckets.push({
      date: d,
      label: d.toLocaleDateString(undefined, { weekday: 'short' }),
      drift: 0,
      leaks: 0,
      validations: 0,
    })
  }

  for (const log of logs) {
    const at = new Date(log.created_at)
    if (Number.isNaN(at.getTime())) continue
    at.setHours(0, 0, 0, 0)
    const bucket = buckets.find((b) => b.date.getTime() === at.getTime())
    if (!bucket) continue
    if (/drift|fingerprint/i.test(log.type)) bucket.drift += 1
    else if (/leak/i.test(log.type)) bucket.leaks += 1
    else if (/schema|validat/i.test(log.type)) bucket.validations += 1
  }

  return buckets.map(({ label, drift, leaks, validations }) => ({
    label,
    drift,
    leaks,
    validations,
  }))
}
