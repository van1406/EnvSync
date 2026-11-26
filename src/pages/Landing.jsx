import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Fingerprint,
  GitBranch,
  KeyRound,
  Lock,
  Radar,
  ScanSearch,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react'
import ThemeToggle from '../components/ThemeToggle.jsx'

const FEATURES = [
  {
    icon: Lock,
    title: 'Zero-knowledge vault',
    body: 'AES-256-GCM encryption happens in your browser. The server only ever stores ciphertext and nonces.',
  },
  {
    icon: Radar,
    title: 'Drift detection',
    body: 'Compare Development, Staging and Production to catch missing or changed variables before deploy.',
  },
  {
    icon: Fingerprint,
    title: 'Fingerprint verification',
    body: 'HMAC-SHA-256 fingerprints prove two environments match without revealing a single secret.',
  },
  {
    icon: ScanSearch,
    title: 'Leak guardian',
    body: 'Scan source files for hardcoded keys, exposed .env files and missing .gitignore protection.',
  },
  {
    icon: ShieldCheck,
    title: 'Schema validation',
    body: 'Define required variables and types once, then validate every environment against the contract.',
  },
  {
    icon: KeyRound,
    title: 'Rotation monitoring',
    body: 'Track rotation age per secret and get alerted when an environment lags behind.',
  },
]

const STEPS = [
  { n: '01', title: 'Import', body: 'Drop in a .env file. Parsing and encryption stay on your device.' },
  { n: '02', title: 'Encrypt', body: 'Each value gets a fresh AES-GCM nonce and an HMAC fingerprint.' },
  { n: '03', title: 'Compare', body: 'Names and fingerprints reveal drift — never the underlying values.' },
  { n: '04', title: 'Sync', body: 'Copy encrypted configs between environments. Decrypt locally on demand.' },
]

const STACK = ['React', 'Vite', 'Tailwind CSS', 'Node.js', 'Express', 'SQLite', 'Web Crypto', 'Recharts']

export default function Landing() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="app-backdrop">
        <span className="orb" style={{ width: 520, height: 520, left: '-12%', top: '-8%', background: 'rgba(79,124,255,.4)' }} />
        <span className="orb" style={{ width: 460, height: 460, right: '-10%', top: '22%', background: 'rgba(168,85,247,.32)', animationDelay: '-5s' }} />
        <span className="orb" style={{ width: 380, height: 380, left: '30%', bottom: '-12%', background: 'rgba(34,211,238,.24)', animationDelay: '-9s' }} />
      </div>

      <header className="sticky top-0 z-40 border-b hairline backdrop-blur-xl" style={{ background: 'var(--panel)' }}>
        <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid place-items-center h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400/90 via-indigo-500 to-fuchsia-500 text-white shadow-glow">
              <ShieldCheck size={18} />
            </span>
            <span className="text-[15px] font-extrabold tracking-tight">EnvSync</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 ml-8 text-[13px] text-secondary">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#how" className="hover:text-white transition-colors">How it works</a>
            <a href="#stack" className="hover:text-white transition-colors">Technology</a>
          </nav>
          <div className="flex-1" />
          <ThemeToggle />
          <Link to="/login" className="btn btn-ghost h-9 hidden sm:inline-flex">Sign in</Link>
          <Link to="/register" className="btn btn-primary h-9">
            Get started <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Hero */}
        <section className="pt-16 sm:pt-24 pb-12 grid lg:grid-cols-[1.05fr_0.95fr] gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          >
            <span className="inline-flex items-center gap-2 badge badge-violet mb-5">
              <Sparkles size={12} /> Zero-knowledge secret management
            </span>
            <h1 className="text-[34px] sm:text-5xl xl:text-[56px] font-extrabold leading-[1.05] tracking-tight">
              Your Secrets.
              <br />
              Your Control.
              <br />
              <span className="text-gradient">Zero Exposure.</span>
            </h1>
            <p className="mt-5 text-[14.5px] sm:text-base text-secondary leading-relaxed max-w-xl">
              Secure your environment variables, eliminate configuration drift and protect your
              development workflow with intelligent secret management.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/register" className="btn btn-primary h-11 px-5">
                Get Started <ArrowRight size={16} />
              </Link>
              <a href="#features" className="btn btn-ghost h-11 px-5">
                Explore Features
              </a>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11.5px] text-muted">
              <span className="inline-flex items-center gap-1.5"><Lock size={12} /> AES-256-GCM</span>
              <span className="inline-flex items-center gap-1.5"><Fingerprint size={12} /> HMAC-SHA-256</span>
              <span className="inline-flex items-center gap-1.5"><GitBranch size={12} /> Local-first</span>
            </div>
          </motion.div>

          {/* Dashboard preview */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 22 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.15, ease: 'easeOut' }}
            className="relative"
          >
            <div className="glass-strong p-4 sm:p-5 animate-floaty">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <span className="badge badge-green"><ShieldCheck size={11} /> Vault unlocked</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mb-3">
                {[
                  ['Health score', '92', 'text-emerald-300'],
                  ['Drift alerts', '3', 'text-amber-300'],
                  ['Encrypted secrets', '18', 'text-indigo-300'],
                  ['Fingerprint alerts', '1', 'text-rose-300'],
                ].map(([label, value, color]) => (
                  <div key={label} className="glass-soft p-3">
                    <p className="text-[10px] uppercase tracking-wider text-muted font-bold">{label}</p>
                    <p className={`text-xl font-extrabold mt-1 ${color}`}>{value}</p>
                  </div>
                ))}
              </div>

              <div className="glass-soft p-3">
                <p className="text-[10px] uppercase tracking-wider text-muted font-bold mb-2.5">
                  Environment comparison
                </p>
                {[
                  ['DATABASE_URL', 'Matched', 'badge-green'],
                  ['JWT_SECRET', 'Missing in Staging', 'badge-red'],
                  ['REDIS_URL', 'Fingerprint differs', 'badge-amber'],
                  ['API_KEY', 'Matches', 'badge-green'],
                ].map(([key, status, tone]) => (
                  <div key={key} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="mono text-[11.5px] text-secondary truncate">{key}</span>
                    <span className={`badge ${tone} shrink-0`}>{status}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex items-center gap-2 px-1 text-[10.5px] text-muted">
                <Lock size={11} /> Values decrypted locally — never sent to the server
              </div>
            </div>
            <div className="absolute -inset-6 -z-10 bg-gradient-to-tr from-indigo-500/20 via-fuchsia-500/10 to-cyan-400/20 blur-3xl" />
          </motion.div>
        </section>

        {/* Security strip */}
        <section className="grid sm:grid-cols-3 gap-3 pb-16">
          {[
            { icon: Lock, title: 'Client-side encryption', body: 'Plaintext never leaves the browser.' },
            { icon: Fingerprint, title: 'Separate comparison key', body: 'Fingerprints cannot decrypt values.' },
            { icon: Zap, title: 'Leak prevention', body: 'Catch exposed secrets before they ship.' },
          ].map(({ icon: Icon, title, body }) => (
            <div key={title} className="glass p-4 flex gap-3 items-start">
              <span className="grid place-items-center h-9 w-9 rounded-lg bg-indigo-500/12 border border-indigo-400/20 text-indigo-300 shrink-0">
                <Icon size={16} />
              </span>
              <div>
                <p className="text-[13px] font-semibold">{title}</p>
                <p className="text-[12px] text-secondary mt-0.5 leading-snug">{body}</p>
              </div>
            </div>
          ))}
        </section>

        {/* Features */}
        <section id="features" className="pb-16 scroll-mt-20">
          <div className="max-w-2xl mb-8">
            <p className="text-[11px] uppercase tracking-[0.18em] text-indigo-300 font-bold mb-2">Features</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Built for developers who ship secrets safely
            </h2>
            <p className="text-[13.5px] text-secondary mt-2.5">
              Not another CRUD dashboard — every surface exists to keep configuration consistent
              without exposing the values behind it.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title} className="glass glass-hover p-5">
                <span className="grid place-items-center h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500/25 to-fuchsia-500/10 border border-white/10 text-indigo-200 mb-3.5">
                  <Icon size={18} />
                </span>
                <h3 className="text-[14px] font-bold">{title}</h3>
                <p className="text-[12.5px] text-secondary mt-1.5 leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="pb-16 scroll-mt-20">
          <div className="glass p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
              <div>
                <p className="text-[11px] uppercase tracking-[0.18em] text-indigo-300 font-bold mb-2">How it works</p>
                <h2 className="text-2xl font-extrabold tracking-tight">Four steps, zero plaintext</h2>
              </div>
              <p className="text-[12px] text-muted max-w-xs">
                The same flow works for the sample Payment Microservice workspace.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {STEPS.map((s) => (
                <div key={s.n} className="glass-soft p-4">
                  <p className="mono text-[11px] text-indigo-300 mb-2">{s.n}</p>
                  <p className="text-[13.5px] font-bold">{s.title}</p>
                  <p className="text-[12px] text-secondary mt-1 leading-relaxed">{s.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Stack */}
        <section id="stack" className="pb-20 scroll-mt-20">
          <div className="text-center mb-6">
            <p className="text-[11px] uppercase tracking-[0.18em] text-indigo-300 font-bold mb-2">Technology</p>
            <h2 className="text-2xl font-extrabold tracking-tight">Modern, auditable stack</h2>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            {STACK.map((tech) => (
              <span key={tech} className="glass-soft px-3.5 py-2 text-[12.5px] text-secondary">
                {tech}
              </span>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t hairline">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="grid place-items-center h-8 w-8 rounded-lg bg-gradient-to-br from-cyan-400/80 via-indigo-500 to-fuchsia-500 text-white">
              <ShieldCheck size={15} />
            </span>
            <div>
              <p className="text-[12.5px] font-bold">EnvSync</p>
              <p className="text-[11px] text-muted">Secrets encrypted on your device.</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-muted">
            <Link to="/login" className="hover:text-white transition-colors">Sign in</Link>
            <Link to="/register" className="hover:text-white transition-colors">Create account</Link>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <span>© {new Date().getFullYear()} EnvSync</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
