/**
 * Demo workspace: Payment Microservice.
 *
 * Sample data is encrypted with the *currently unlocked session key* and lives
 * only in memory — it is never persisted to the server and is clearly labelled
 * as sample data everywhere it appears. Fingerprints are real HMAC values, so
 * drift and fingerprint verification behave exactly as they do for real data.
 */

import { encryptValue, fingerprintValue } from './crypto.js'

const SAMPLE = [
  // key, development, staging, production, rotationDays
  ['DATABASE_URL', 'postgres://dev:dev@localhost:5432/payments', 'postgres://stage:stage@db-stage:5432/payments', 'postgres://prod:prod@db-prod:5432/payments', 30],
  ['JWT_SECRET', 'dev_jwt_9f3a1c7e2b4d', 'dev_jwt_9f3a1c7e2b4d', 'prod_jwt_71ba0e49c3f2', 14],
  ['API_KEY', 'sk_test_51HdemoDEV0001', 'sk_test_51HdemoSTG0002', 'sk_live_51HdemoPRD0003', 30],
  ['REDIS_URL', 'redis://localhost:6379', 'redis://cache-stage:6379', 'redis://cache-stage:6379', 60],
  ['PORT', '4000', '4000', '8080', 90],
  // present in dev only -> drift
  ['DEBUG', 'true', '', '', 90],
  // present in prod only -> newly added
  ['SENTRY_DSN', '', '', 'https://demo@sentry.example/42', 60],
]

const DEMO_PROJECT_ID = 'demo-project-payments'
const ENV_NAMES = ['Development', 'Staging', 'Production']

export const DEMO_FILES = [
  {
    name: 'config.js',
    content: `// Payment service bootstrap
const config = {
  port: 4000,
  apiKey: "sk_live_51HdemoPRD0003",
  jwtSecret: "prod_jwt_71ba0e49c3f2",
};

export default config;
`,
  },
  {
    name: '.env',
    content: `DATABASE_URL=postgres://prod:prod@db-prod:5432/payments
JWT_SECRET=prod_jwt_71ba0e49c3f2
API_KEY=sk_live_51HdemoPRD0003
`,
  },
  {
    name: '.gitignore',
    content: `node_modules
dist
`,
  },
  {
    name: 'docker-compose.yml',
    content: `services:
  db:
    image: postgres:16
    environment:
      POSTGRES_PASSWORD: "SuperSecret123!"
`,
  },
  {
    name: 'test-config.js',
    content: `export const TEST_PASSWORD = "test-password-123";
export const headers = { Authorization: "Bearer " + process.env.API_KEY };
`,
  },
]

export function isDemoId(id) {
  return typeof id === 'string' && id.startsWith('demo-')
}

export const DEMO_PROJECT_NAME = 'Payment Microservice'
export const DEMO_PROJECT = DEMO_PROJECT_ID

/** Build a fresh demo workspace encrypted under the current session keys. */
export async function buildDemoWorkspace(keys) {
  const stamp = new Date().toISOString()

  const environments = ENV_NAMES.map((name, i) => ({
    id: `demo-env-${i}`,
    project_id: DEMO_PROJECT_ID,
    name,
    created_at: stamp,
  }))

  const secrets = []
  const today = Date.now()

  for (const [key, dev, stg, prod, rotationDays] of SAMPLE) {
    const values = [dev, stg, prod]
    for (let i = 0; i < values.length; i += 1) {
      const value = values[i]
      if (!value) continue
      const { ciphertext, iv } = await encryptValue(keys.aesKey, value)
      const fingerprint = await fingerprintValue(keys.hmacKey, value)
      const updated = new Date(today - (i === 0 ? 46 : i === 1 ? 21 : 5) * 86400000).toISOString()
      secrets.push({
        id: `demo-secret-${key}-${i}`,
        environment_id: `demo-env-${i}`,
        key,
        ciphertext,
        iv,
        alg: 'AES-256-GCM',
        fingerprint,
        rotation_days: rotationDays,
        rotated_at: updated,
        updated_at: updated,
      })
    }
  }

  const project = {
    id: DEMO_PROJECT_ID,
    user_id: 'demo',
    name: DEMO_PROJECT_NAME,
    description: 'Sample payment microservice with intentional configuration drift.',
    created_at: stamp,
    demo: true,
  }

  const schema = {
    DATABASE_URL: { type: 'string', required: true },
    JWT_SECRET: { type: 'string', required: true },
    API_KEY: { type: 'string', required: true },
    REDIS_URL: { type: 'string', required: false },
    PORT: { type: 'number', required: true },
    DEBUG: { type: 'boolean', required: false },
  }

  const logs = [
    ['drift.detected', 'Drift detected: JWT_SECRET differs between Development and Production', 'warning'],
    ['fingerprint.mismatch', 'Fingerprint mismatch on API_KEY between Staging and Production', 'warning'],
    ['leak.detected', 'Potential secret leak: sk_live_ key found in config.js', 'critical'],
    ['schema.validated', 'Schema validation completed for Development — 1 missing variable', 'info'],
    ['secrets.encrypted', '5 secrets encrypted locally with AES-256-GCM', 'success'],
  ].map(([type, message, severity], i) => ({
    id: `demo-log-${i}`,
    type,
    message,
    severity,
    created_at: new Date(today - (i + 1) * 3600000).toISOString(),
    project_id: DEMO_PROJECT_ID,
    demo: true,
  }))

  return {
    projects: [project],
    environments,
    secrets,
    schemas: [{ project_id: DEMO_PROJECT_ID, json: JSON.stringify(schema), updated_at: stamp }],
    logs,
  }
}
