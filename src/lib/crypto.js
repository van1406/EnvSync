/**
 * EnvSync client-side cryptography.
 *
 * Everything in this module runs in the browser. Plaintext secret values and
 * the user's master password never leave this file's callers, and never reach
 * the backend.
 *
 * Design:
 *  - Master password -> three independent keys via PBKDF2-SHA-256 with
 *    purpose-separated salts (auth / encryption / comparison).
 *  - Secrets encrypted with AES-256-GCM using a fresh 12-byte random nonce
 *    per value. Nonces are never reused: every encrypt() call generates one.
 *  - Comparison uses HMAC-SHA-256 over the value with a *separate* key, so an
 *    exposed fingerprint key cannot decrypt anything and vice versa.
 *  - Only the auth key (a derived, non-reversible verifier) is sent to the
 *    server, and the server bcrypt-hashes it again at rest.
 */

const enc = new TextEncoder()
const dec = new TextDecoder()

const PBKDF2_ITERATIONS = 210_000

export const SALT_PREFIX = {
  auth: 'envsync:auth:v1:',
  encryption: 'envsync:enc:v1:',
  comparison: 'envsync:cmp:v1:',
}

export function toBase64(bytes) {
  let binary = ''
  const view = new Uint8Array(bytes)
  const chunk = 0x8000
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode.apply(null, view.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function fromBase64(value) {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function deriveKey(password, purpose, email) {
  if (!password) throw new Error('Master password is required')
  const material = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const salt = enc.encode(SALT_PREFIX[purpose] + email.trim().toLowerCase())
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material,
    256,
  )
  return new Uint8Array(bits)
}

/**
 * Derive the three working keys for a session.
 * Returns hex auth verifier (safe to transmit) plus raw key material kept only
 * in React memory for the lifetime of the session.
 */
export async function deriveSessionKeys(password, email) {
  const [authBits, encBits, cmpBits] = await Promise.all([
    deriveKey(password, 'auth', email),
    deriveKey(password, 'encryption', email),
    deriveKey(password, 'comparison', email),
  ])

  const aesKey = await crypto.subtle.importKey('raw', encBits, { name: 'AES-GCM' }, false, [
    'encrypt',
    'decrypt',
  ])
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    cmpBits,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )

  return {
    authVerifier: toHex(authBits),
    aesKey,
    hmacKey,
    // cheap non-secret marker so the UI can tell the vault is unlocked
    keyId: toHex(cmpBits.slice(0, 4)),
  }
}

/** Encrypt one variable value. Returns ciphertext + nonce, both base64. */
export async function encryptValue(aesKey, plaintext) {
  const nonce = crypto.getRandomValues(new Uint8Array(12))
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, tagLength: 128 },
    aesKey,
    enc.encode(plaintext),
  )
  return {
    ciphertext: toBase64(ciphertext),
    iv: toBase64(nonce),
    alg: 'AES-256-GCM',
    v: 1,
  }
}

/** Decrypt one value locally. Throws if the tag does not verify. */
export async function decryptValue(aesKey, ciphertext, iv) {
  const plaintext = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: fromBase64(iv), tagLength: 128 },
    aesKey,
    fromBase64(ciphertext),
  )
  return dec.decode(plaintext)
}

/** Deterministic HMAC-SHA-256 fingerprint, used to compare values without revealing them. */
export async function fingerprintValue(hmacKey, value) {
  const signature = await crypto.subtle.sign('HMAC', hmacKey, enc.encode(value))
  return toHex(signature)
}

/** Short display form of a fingerprint (first 12 hex chars). */
export function shortFingerprint(fingerprint) {
  if (!fingerprint) return '—'
  return `${fingerprint.slice(0, 6)}…${fingerprint.slice(-6)}`
}

/* ------------------------------------------------------------------ */
/* .env parsing                                                        */
/* ------------------------------------------------------------------ */

/**
 * Parse .env content into [{ key, value }].
 * Supports: comments, `export` prefix, single/double quotes, inline comments
 * outside quotes, escaped newlines, and blank lines.
 */
/** Index of the first unescaped closing quote, or -1. */
function closingQuoteIndex(buffer, quote) {
  for (let index = 0; index < buffer.length; index += 1) {
    if (quote === '"' && buffer[index] === '\\') {
      index += 1
      continue
    }
    if (buffer[index] === quote) return index
  }
  return -1
}

export function parseEnv(text) {
  const entries = []
  const lines = String(text).replace(/\r\n/g, '\n').split('\n')
  let i = 0

  while (i < lines.length) {
    const trimmed = lines[i].trim()
    i += 1
    if (!trimmed || trimmed.startsWith('#')) continue

    const body = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed
    const eq = body.indexOf('=')
    if (eq === -1) continue

    const key = body.slice(0, eq).trim()
    if (!/^[A-Za-z_][A-Za-z0-9_.]*$/.test(key)) continue

    const rest = body.slice(eq + 1).trim()
    const quote = rest[0]
    let value = ''

    if (quote === '"' || quote === "'") {
      // Consume continuation lines until the closing quote is found.
      let buffer = rest.slice(1)
      let end = closingQuoteIndex(buffer, quote)
      while (end === -1 && i < lines.length) {
        buffer += '\n' + lines[i]
        i += 1
        end = closingQuoteIndex(buffer, quote)
      }
      value = end === -1 ? buffer : buffer.slice(0, end)
      if (quote === '"') {
        value = value
          .replace(/\\n/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, '\\')
      }
    } else {
      const hashAt = rest.search(/\s#/)
      value = (hashAt === -1 ? rest : rest.slice(0, hashAt)).trim()
    }

    entries.push({ key, value })
  }

  return entries
}

/** Serialize [{ key, value }] back into a .env file. */
export function stringifyEnv(entries) {
  return entries
    .map(({ key, value }) => {
      const needsQuotes = /[\s#"']|^$/.test(value)
      const escaped = needsQuotes
        ? `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`
        : value
      return `${key}=${escaped}`
    })
    .join('\n')
}

/** Convert entries into a key/value map. */
export function envToMap(entries) {
  return entries.reduce((acc, { key, value }) => {
    acc[key] = value
    return acc
  }, {})
}
