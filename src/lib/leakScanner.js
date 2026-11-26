/**
 * Local secret leak scanner. Runs entirely in the browser — scanned source and
 * matched values are never uploaded.
 */

const PATTERNS = [
  {
    id: 'aws-access-key',
    label: 'AWS access key ID',
    severity: 'high',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    remediation: 'Revoke the key in IAM, rotate it, and load it from the environment at runtime.',
  },
  {
    id: 'stripe-live',
    label: 'Stripe live secret key',
    severity: 'high',
    regex: /\bsk_live_[0-9a-zA-Z]{16,}\b/g,
    remediation: 'Roll the key in the Stripe dashboard and keep it in the encrypted vault only.',
  },
  {
    id: 'stripe-test',
    label: 'Stripe test key',
    severity: 'low',
    regex: /\bsk_test_[0-9a-zA-Z]{16,}\b/g,
    remediation: 'Move test keys to environment variables as well — they still grant API access.',
  },
  {
    id: 'github-token',
    label: 'GitHub token',
    severity: 'high',
    regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
    remediation: 'Revoke the token in GitHub settings and issue a scoped replacement.',
  },
  {
    id: 'google-api-key',
    label: 'Google API key',
    severity: 'high',
    regex: /\bAIza[0-9A-Za-z-_]{35}\b/g,
    remediation: 'Restrict or rotate the key in Google Cloud Console, then load it from the vault.',
  },
  {
    id: 'openai-key',
    label: 'OpenAI API key',
    severity: 'high',
    regex: /\bsk-(?:proj-)?[A-Za-z0-9]{32,}\b/g,
    remediation: 'Revoke the key in the OpenAI dashboard and store the replacement encrypted.',
  },
  {
    id: 'slack-token',
    label: 'Slack token',
    severity: 'high',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
    remediation: 'Revoke the token in your Slack app configuration.',
  },
  {
    id: 'private-key',
    label: 'Private key block',
    severity: 'critical',
    regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g,
    remediation: 'Remove the key from the repository, rotate the key pair, and store it outside Git.',
  },
  {
    id: 'jwt-secret',
    label: 'Hardcoded JWT secret',
    severity: 'high',
    regex: /(?:jwt[_-]?secret|JWT_SECRET)\s*[:=]\s*['"`]([^'"`\s]{8,})['"`]/gi,
    secretGroup: 1,
    remediation: 'Load the JWT secret from the encrypted vault at runtime and rotate it.',
  },
  {
    id: 'hardcoded-password',
    label: 'Hardcoded password',
    severity: 'high',
    regex: /(?:password|passwd|pwd)\s*[:=]\s*['"`]([^'"`\s]{6,})['"`]/gi,
    secretGroup: 1,
    remediation: 'Replace the literal with an environment variable and rotate the credential.',
  },
  {
    id: 'db-credential-url',
    label: 'Database URL with credentials',
    severity: 'medium',
    regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:'"`]+:[^\s@'"`]+@/gi,
    remediation: 'Move the connection string to the vault; never commit credentials in URLs.',
  },
  {
    id: 'bearer-token',
    label: 'Bearer token literal',
    severity: 'medium',
    regex: /Bearer\s+[A-Za-z0-9\-._~+/]{20,}=*/g,
    secretGroup: 0,
    remediation: 'Load tokens at runtime instead of embedding them in source.',
  },
  {
    id: 'generic-api-key',
    label: 'Potential API key assignment',
    severity: 'low',
    regex: /(?:api[_-]?key|access[_-]?token|secret[_-]?key)\s*[:=]\s*['"`]([A-Za-z0-9_\-]{16,})['"`]/gi,
    secretGroup: 1,
    remediation: 'Confirm whether this is a real credential; if so, rotate and move it to the vault.',
  },
]

const SEVERITY_WEIGHT = { critical: 22, high: 18, medium: 9, low: 4 }
const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 }

export function maskFinding(value) {
  const str = String(value)
  if (str.length <= 8) return '•'.repeat(Math.max(4, str.length))
  return `${str.slice(0, 4)}${'•'.repeat(Math.min(18, str.length - 8))}${str.slice(-4)}`
}

function isGitIgnoringEnv(content) {
  return /^\s*(?:\/)?\.?env(?:\..*)?\s*$/m.test(content) || /^\s*\*\.env\s*$/m.test(content)
}

/** Scan a list of { name, content } files. Returns findings and a score. */
export function scanFiles(files) {
  const findings = []
  const notes = []

  const names = files.map((f) => f.name.toLowerCase())
  const gitignore = files.find((f) => /(^|\/)\.gitignore$/.test(f.name))

  for (const file of files) {
    const lines = file.content.split(/\r?\n/)

    for (const pattern of PATTERNS) {
      for (let index = 0; index < lines.length; index += 1) {
        const line = lines[index]
        // Skip obvious placeholder values so the report stays meaningful.
        if (/example|placeholder|your[_-]?key|change[_-]?me|xxx|<[^>]+>/i.test(line)) continue

        pattern.regex.lastIndex = 0
        const match = pattern.regex.exec(line)
        if (!match) continue

        const raw = pattern.secretGroup !== undefined ? match[pattern.secretGroup] : match[0]
        if (!raw) continue

        findings.push({
          id: `${file.name}:${index + 1}:${pattern.id}`,
          file: file.name,
          line: index + 1,
          category: pattern.label,
          severity: pattern.severity,
          masked: maskFinding(raw),
          remediation: pattern.remediation,
          snippet: line.trim().slice(0, 120),
        })
        // one finding per pattern per line is enough
        break
      }
    }
  }

  const envFiles = files.filter((f) => /(^|\/)\.env(\.|$)/i.test(f.name) || /(^|\/)\.env\./i.test(f.name))
  if (envFiles.length) {
    findings.push({
      id: 'env-file-included',
      file: envFiles[0].name,
      line: 1,
      category: '.env file included in project',
      severity: 'high',
      masked: envFiles[0].name,
      remediation: 'Remove the .env file from the repository, rotate every value it contained, and add it to .gitignore.',
      snippet: 'Environment file present in the scanned project',
    })
  }

  if (!gitignore) {
    notes.push({
      id: 'no-gitignore',
      severity: 'medium',
      title: 'No .gitignore found',
      detail: 'Without a .gitignore, .env files and key material can be committed accidentally.',
    })
  } else if (!isGitIgnoringEnv(gitignore.content)) {
    notes.push({
      id: 'gitignore-missing-env',
      severity: 'medium',
      title: '.env is not protected by .gitignore',
      detail: 'Add a `.env` (and `.env.*`) rule so local secrets cannot be committed.',
    })
  } else {
    notes.push({
      id: 'gitignore-ok',
      severity: 'success',
      title: '.env is ignored by .gitignore',
      detail: 'Sensitive environment files are excluded from version control.',
    })
  }

  findings.sort(
    (a, b) =>
      SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.file.localeCompare(b.file),
  )

  const penalty = findings.reduce((sum, f) => sum + (SEVERITY_WEIGHT[f.severity] || 0), 0)
  const score = Math.max(0, Math.min(100, 100 - penalty))

  return {
    findings,
    notes,
    score,
    counts: {
      critical: findings.filter((f) => f.severity === 'critical').length,
      high: findings.filter((f) => f.severity === 'high').length,
      medium: findings.filter((f) => f.severity === 'medium').length,
      low: findings.filter((f) => f.severity === 'low').length,
    },
    filesScanned: files.length,
    scannedAt: new Date().toISOString(),
  }
}
