# EnvSync

Local-first, zero-knowledge environment variable and secret management for developers.

Secrets are encrypted in the browser with AES-256-GCM before they ever reach the API. The
server stores ciphertext, nonces, HMAC fingerprints and metadata — never plaintext values and
never the master password.

## Features

| Feature | What it actually does |
| --- | --- |
| Zero-knowledge vault | `.env` parsing, AES-256-GCM encryption and decryption in the browser |
| Drift detection | Compares variable presence and HMAC fingerprints across environments; encrypted sync copies ciphertext only |
| Fingerprint verification | HMAC-SHA-256 with a separate comparison key derived from the master password |
| Leak Guardian | Local regex scan of source/`.env` files for hardcoded credentials, plus `.gitignore` checks |
| Schema validation | Validates required variables, types, enums and patterns after local decryption |
| Rotation monitor | Tracks rotation age and fingerprint consistency; rotation re-encrypts a new value locally |
| Activity logs | Security events with no secret values; filterable and exportable |
| Demo workspace | "Payment Microservice" with intentional drift, encrypted in memory and clearly labelled |

## Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide, Framer Motion, Recharts, React Router
- **Backend:** Node.js, Express, `node:sqlite` (built into Node 22+, no native build step)
- **Crypto:** Web Crypto API — PBKDF2-SHA-256 (210,000 iterations), AES-256-GCM, HMAC-SHA-256

## Requirements

- Node.js **22 or newer** (the API uses the built-in `node:sqlite` module; tested on Node 24)

## Setup

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173
- API: http://localhost:4000

`npm run dev` runs the API and Vite together with a proxy from `/api` to port 4000.

### Production-style run

```bash
npm run build
npm start        # serves the built SPA and the API from http://localhost:4000
```

### Environment configuration

Copy `.env.example` to `.env` and adjust if needed:

```bash
cp .env.example .env
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `JWT_SECRET` | generated into `data/.jwt-secret` | Session token signing key |
| `DATABASE_PATH` | `./data/envsync.sqlite` | SQLite file location |
| `CLIENT_ORIGIN` | `http://localhost:5173` | CORS origin for the dev frontend |

The real `.env` is git-ignored. Never commit it.

### Database

SQLite is created automatically at `data/envsync.sqlite` on first run. No migration step is
needed. Delete `data/` to reset all accounts and encrypted data (sample data is in memory only).

## Try it

1. Create an account — the master password derives your keys in the browser.
2. On the dashboard, click **Load demo workspace**.
3. Open **Drift Detection** to see matched, changed, missing and newly added variables, then
   select rows and run an encrypted sync (confirmation required).
4. Open **Fingerprint** to see HMAC comparisons across environments.
5. Open **Leak Guardian** → **Load sample project** → **Scan** to get a security report.
6. Open **Schema Validator**, pick an environment and click **Validate**.

Reloading the page locks the vault (keys are memory-only) and asks for the master password again.

## Security model

- Master password is never stored or transmitted. A PBKDF2-derived auth verifier is sent for
  authentication and bcrypt-hashed server-side.
- Three keys are derived independently: auth, encryption and comparison. The comparison key
  cannot decrypt anything.
- Every encryption uses a fresh 96-bit random nonce; nonces are never reused with a key.
- The API rejects payloads containing `value`/`plaintext` fields — plaintext cannot be stored.
- Secret values are never written to logs, error messages or the browser console.
- Revealed values auto-hide after 20 seconds.

Honest limitations:

- There is no password reset. Losing the master password means losing access to the data.
- Access tokens are stored in `localStorage`; keys are not. A reload requires re-unlocking.
- In-memory demo data is re-created per session and never persisted.
- Rotation alerts are based on the last recorded change, not provider-verified expiry.
- OAuth provider buttons and ZIP upload in Leak Guardian are UI prototypes, labelled as such.

## Project structure

```
server/
  index.js        Express API (auth, projects, environments, ciphertext secrets, schemas, logs)
  db.js           SQLite schema
src/
  components/     App shell, UI primitives, theme toggle, import modal
  context/        Auth (keys in memory), Workspace, Theme, Toasts
  lib/            crypto.js, insights.js, leakScanner.js, demo.js, api.js
  pages/          Landing, auth, dashboard and the ten feature screens
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | API + Vite dev server |
| `npm run dev:api` | API only, with `--watch` |
| `npm run dev:web` | Vite only |
| `npm run build` | Production build to `dist/` |
| `npm start` | Serve `dist/` and the API on port 4000 |
