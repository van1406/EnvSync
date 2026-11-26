import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import db from './db.js'

const PORT = Number(process.env.PORT || 4000)
const ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173'

/* ------------------------------------------------------------------ */
/* JWT secret: env var, or a persisted random dev secret              */
/* ------------------------------------------------------------------ */

function resolveJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET
  const dir = path.dirname(process.env.DATABASE_PATH || path.resolve('data/envsync.sqlite'))
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, '.jwt-secret')
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim()
  const secret = crypto.randomBytes(48).toString('hex')
  fs.writeFileSync(file, secret, { mode: 0o600 })
  console.warn('[envsync] JWT_SECRET not set — generated a local dev secret in data/.jwt-secret')
  return secret
}

const JWT_SECRET = resolveJwtSecret()
const now = () => new Date().toISOString()
const uid = () => crypto.randomUUID()

const app = express()
app.use(cors({ origin: ORIGIN }))
app.use(express.json({ limit: '2mb' }))

/* ------------------------------------------------------------------ */
/* Auth helpers                                                        */
/* ------------------------------------------------------------------ */

function signToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, JWT_SECRET, { expiresIn: '12h' })
}

function auth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Authentication required' })
  try {
    const payload = jwt.verify(token, JWT_SECRET)
    const user = db.prepare('SELECT id, email, username, created_at FROM users WHERE id = ?').get(payload.sub)
    if (!user) return res.status(401).json({ error: 'Session invalid' })
    req.user = user
    next()
  } catch {
    return res.status(401).json({ error: 'Session expired or invalid' })
  }
}

function ownProject(projectId, userId) {
  return db.prepare('SELECT * FROM projects WHERE id = ? AND user_id = ?').get(projectId, userId)
}

function ownEnvironment(environmentId, userId) {
  return db
    .prepare(
      `SELECT e.* FROM environments e
       JOIN projects p ON p.id = e.project_id
       WHERE e.id = ? AND p.user_id = ?`,
    )
    .get(environmentId, userId)
}

function addLog(userId, type, message, severity = 'info', projectId = null) {
  db.prepare(
    'INSERT INTO logs (id, user_id, type, message, severity, project_id, created_at) VALUES (?,?,?,?,?,?,?)',
  ).run(uid(), userId, type, message, severity, projectId, now())
}

/* ------------------------------------------------------------------ */
/* Auth routes                                                         */
/* ------------------------------------------------------------------ */

app.post('/api/auth/register', async (req, res) => {
  const { email, username, authVerifier } = req.body || {}
  if (!email || !username || !authVerifier) {
    return res.status(400).json({ error: 'email, username and authVerifier are required' })
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter a valid email address' })
  }
  if (String(authVerifier).length < 32) {
    return res.status(400).json({ error: 'Invalid auth verifier' })
  }

  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase())
  if (exists) return res.status(409).json({ error: 'An account with this email already exists' })

  // The client sends a PBKDF2 verifier, never the master password. We bcrypt it at rest.
  const passwordHash = await bcrypt.hash(authVerifier, 12)
  const id = uid()
  db.prepare(
    'INSERT INTO users (id, email, username, password_hash, created_at) VALUES (?,?,?,?,?)',
  ).run(id, email.toLowerCase(), username, passwordHash, now())

  addLog(id, 'account.created', `Account created for ${email}`, 'success')
  const user = { id, email: email.toLowerCase(), username, created_at: now() }
  res.status(201).json({ token: signToken(user), user })
})

app.post('/api/auth/login', async (req, res) => {
  const { email, authVerifier } = req.body || {}
  if (!email || !authVerifier) return res.status(400).json({ error: 'email and authVerifier required' })

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase())
  if (!row) return res.status(401).json({ error: 'Incorrect email or master password' })

  const ok = await bcrypt.compare(authVerifier, row.password_hash)
  if (!ok) {
    addLog(row.id, 'auth.failed', 'Failed sign-in attempt', 'warning')
    return res.status(401).json({ error: 'Incorrect email or master password' })
  }

  addLog(row.id, 'auth.login', 'Signed in', 'info')
  const user = { id: row.id, email: row.email, username: row.username, created_at: row.created_at }
  res.json({ token: signToken(user), user })
})

app.get('/api/auth/me', auth, (req, res) => {
  res.json({
    user: req.user,
    stats: {
      projects: db.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ?').get(req.user.id).n,
      secrets: db
        .prepare(
          `SELECT COUNT(*) AS n FROM secrets s
           JOIN environments e ON e.id = s.environment_id
           JOIN projects p ON p.id = e.project_id
           WHERE p.user_id = ?`,
        )
        .get(req.user.id).n,
    },
  })
})

/* ------------------------------------------------------------------ */
/* Workspace                                                           */
/* ------------------------------------------------------------------ */

app.get('/api/workspace', auth, (req, res) => {
  const projects = db
    .prepare('SELECT * FROM projects WHERE user_id = ? ORDER BY created_at ASC')
    .all(req.user.id)

  const environments = db
    .prepare(
      `SELECT e.* FROM environments e JOIN projects p ON p.id = e.project_id
       WHERE p.user_id = ? ORDER BY e.created_at ASC`,
    )
    .all(req.user.id)

  const secrets = db
    .prepare(
      `SELECT s.id, s.environment_id, s.key, s.ciphertext, s.iv, s.alg, s.fingerprint,
              s.rotation_days, s.rotated_at, s.updated_at
       FROM secrets s
       JOIN environments e ON e.id = s.environment_id
       JOIN projects p ON p.id = e.project_id
       WHERE p.user_id = ?`,
    )
    .all(req.user.id)

  const schemas = db
    .prepare(
      `SELECT sc.project_id, sc.json, sc.updated_at FROM schemas sc
       JOIN projects p ON p.id = sc.project_id WHERE p.user_id = ?`,
    )
    .all(req.user.id)

  const logs = db
    .prepare('SELECT * FROM logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 80')
    .all(req.user.id)

  res.json({ projects, environments, secrets, schemas, logs })
})

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

app.post('/api/projects', auth, (req, res) => {
  const { name, description = '' } = req.body || {}
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Project name is required' })

  const id = uid()
  db.prepare('INSERT INTO projects (id, user_id, name, description, created_at) VALUES (?,?,?,?,?)').run(
    id,
    req.user.id,
    String(name).trim(),
    String(description),
    now(),
  )
  addLog(req.user.id, 'project.created', `Project "${String(name).trim()}" created`, 'success', id)
  res.status(201).json({ project: db.prepare('SELECT * FROM projects WHERE id = ?').get(id) })
})

app.patch('/api/projects/:id', auth, (req, res) => {
  const project = ownProject(req.params.id, req.user.id)
  if (!project) return res.status(404).json({ error: 'Project not found' })

  const { name, description } = req.body || {}
  if (name !== undefined && !String(name).trim()) {
    return res.status(400).json({ error: 'Project name cannot be empty' })
  }
  db.prepare('UPDATE projects SET name = ?, description = ? WHERE id = ?').run(
    name !== undefined ? String(name).trim() : project.name,
    description !== undefined ? String(description) : project.description,
    project.id,
  )
  addLog(req.user.id, 'project.updated', `Project "${project.name}" updated`, 'info', project.id)
  res.json({ project: db.prepare('SELECT * FROM projects WHERE id = ?').get(project.id) })
})

app.delete('/api/projects/:id', auth, (req, res) => {
  const project = ownProject(req.params.id, req.user.id)
  if (!project) return res.status(404).json({ error: 'Project not found' })
  db.prepare('DELETE FROM projects WHERE id = ?').run(project.id)
  addLog(req.user.id, 'project.deleted', `Project "${project.name}" deleted`, 'warning')
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* Environments                                                        */
/* ------------------------------------------------------------------ */

app.post('/api/projects/:id/environments', auth, (req, res) => {
  const project = ownProject(req.params.id, req.user.id)
  if (!project) return res.status(404).json({ error: 'Project not found' })

  const { name } = req.body || {}
  if (!name || !String(name).trim()) return res.status(400).json({ error: 'Environment name is required' })

  const id = uid()
  db.prepare('INSERT INTO environments (id, project_id, name, created_at) VALUES (?,?,?,?)').run(
    id,
    project.id,
    String(name).trim(),
    now(),
  )
  addLog(
    req.user.id,
    'environment.created',
    `Environment "${String(name).trim()}" added to ${project.name}`,
    'success',
    project.id,
  )
  res.status(201).json({ environment: db.prepare('SELECT * FROM environments WHERE id = ?').get(id) })
})

app.delete('/api/environments/:id', auth, (req, res) => {
  const env = ownEnvironment(req.params.id, req.user.id)
  if (!env) return res.status(404).json({ error: 'Environment not found' })
  db.prepare('DELETE FROM environments WHERE id = ?').run(env.id)
  addLog(req.user.id, 'environment.deleted', `Environment "${env.name}" deleted`, 'warning', env.project_id)
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* Secrets — ciphertext only. The server never sees plaintext.         */
/* ------------------------------------------------------------------ */

app.get('/api/environments/:id/secrets', auth, (req, res) => {
  const env = ownEnvironment(req.params.id, req.user.id)
  if (!env) return res.status(404).json({ error: 'Environment not found' })
  const rows = db
    .prepare(
      `SELECT id, key, ciphertext, iv, alg, fingerprint, rotation_days, rotated_at, updated_at
       FROM secrets WHERE environment_id = ? ORDER BY key ASC`,
    )
    .all(env.id)
  res.json({ secrets: rows })
})

app.put('/api/environments/:id/secrets', auth, (req, res) => {
  const env = ownEnvironment(req.params.id, req.user.id)
  if (!env) return res.status(404).json({ error: 'Environment not found' })

  const incoming = req.body?.secrets
  if (!Array.isArray(incoming)) return res.status(400).json({ error: 'secrets[] is required' })

  // Reject anything that looks like plaintext being smuggled to the server.
  for (const s of incoming) {
    if (s.value !== undefined || s.plaintext !== undefined) {
      return res.status(400).json({ error: 'Refused: plaintext secret values must never be sent to the server' })
    }
    if (!s.key || !s.ciphertext || !s.iv) {
      return res.status(400).json({ error: 'Each secret requires key, ciphertext and iv' })
    }
    if (s.alg && s.alg !== 'AES-256-GCM') {
      return res.status(400).json({ error: 'Unsupported cipher' })
    }
  }

  const timestamp = now()
  const upsert = db.prepare(
    `INSERT INTO secrets (id, environment_id, key, ciphertext, iv, alg, fingerprint, rotation_days, rotated_at, updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(environment_id, key) DO UPDATE SET
       ciphertext = excluded.ciphertext,
       iv = excluded.iv,
       alg = excluded.alg,
       fingerprint = excluded.fingerprint,
       rotation_days = excluded.rotation_days,
       rotated_at = CASE
         WHEN secrets.fingerprint IS NULL OR secrets.fingerprint <> excluded.fingerprint
         THEN excluded.updated_at ELSE secrets.rotated_at END,
       updated_at = excluded.updated_at`,
  )

  db.exec('BEGIN')
  try {
    for (const s of incoming) {
      const existing = db
        .prepare('SELECT * FROM secrets WHERE environment_id = ? AND key = ?')
        .get(env.id, s.key)
      upsert.run(
        existing?.id || uid(),
        env.id,
        s.key,
        s.ciphertext,
        s.iv,
        'AES-256-GCM',
        s.fingerprint || null,
        Number.isInteger(s.rotationDays) && s.rotationDays > 0 ? s.rotationDays : 30,
        timestamp,
        timestamp,
      )
    }
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  addLog(
    req.user.id,
    'secrets.saved',
    `${incoming.length} encrypted secret${incoming.length === 1 ? '' : 's'} saved to "${env.name}"`,
    'success',
    env.project_id,
  )
  res.json({ ok: true, count: incoming.length })
})

app.delete('/api/secrets/:id', auth, (req, res) => {
  const row = db
    .prepare(
      `SELECT s.id, s.key, p.user_id, e.project_id FROM secrets s
       JOIN environments e ON e.id = s.environment_id
       JOIN projects p ON p.id = e.project_id
       WHERE s.id = ?`,
    )
    .get(req.params.id)
  if (!row || row.user_id !== req.user.id) return res.status(404).json({ error: 'Secret not found' })

  db.prepare('DELETE FROM secrets WHERE id = ?').run(row.id)
  addLog(req.user.id, 'secret.deleted', `Secret "${row.key}" deleted`, 'warning', row.project_id)
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

app.get('/api/projects/:id/schema', auth, (req, res) => {
  const project = ownProject(req.params.id, req.user.id)
  if (!project) return res.status(404).json({ error: 'Project not found' })
  const row = db.prepare('SELECT json FROM schemas WHERE project_id = ?').get(project.id)
  res.json({ schema: row ? JSON.parse(row.json) : null })
})

app.put('/api/projects/:id/schema', auth, (req, res) => {
  const project = ownProject(req.params.id, req.user.id)
  if (!project) return res.status(404).json({ error: 'Project not found' })

  const schema = req.body?.schema
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) {
    return res.status(400).json({ error: 'schema must be an object keyed by variable name' })
  }
  db.prepare(
    `INSERT INTO schemas (project_id, json, updated_at) VALUES (?,?,?)
     ON CONFLICT(project_id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at`,
  ).run(project.id, JSON.stringify(schema), now())

  addLog(req.user.id, 'schema.saved', `Schema saved for "${project.name}"`, 'success', project.id)
  res.json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* Logs                                                                */
/* ------------------------------------------------------------------ */

app.get('/api/logs', auth, (req, res) => {
  const logs = db
    .prepare('SELECT * FROM logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 200')
    .all(req.user.id)
  res.json({ logs })
})

app.post('/api/logs', auth, (req, res) => {
  const { type, message, severity = 'info', projectId = null } = req.body || {}
  if (!type || !message) return res.status(400).json({ error: 'type and message are required' })
  addLog(req.user.id, String(type).slice(0, 64), String(message).slice(0, 500), severity, projectId)
  res.status(201).json({ ok: true })
})

/* ------------------------------------------------------------------ */
/* Static build (production)                                           */
/* ------------------------------------------------------------------ */

const dist = path.resolve('dist')
if (fs.existsSync(dist)) {
  app.use(express.static(dist))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(dist, 'index.html'))
  })
}

app.use((err, _req, res, _next) => {
  console.error('[envsync]', err.message)
  res.status(500).json({ error: 'Internal server error' })
})

app.listen(PORT, () => {
  console.log(`[envsync] API listening on http://localhost:${PORT}`)
})
