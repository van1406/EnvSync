import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

export default function Login() {
  const { login, isAuthenticated, isUnlocked } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (isAuthenticated && isUnlocked) {
    navigate(location.state?.from || '/app', { replace: true })
  }

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (!email.trim() || !password) {
      setError('Enter your email and master password.')
      return
    }
    setBusy(true)
    try {
      await login(email.trim(), password)
      toast.success('Vault unlocked. Keys derived in your browser.')
      navigate(location.state?.from || '/app', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen">
      <div className="app-backdrop">
        <span className="orb" style={{ width: 460, height: 460, left: '-6%', bottom: '-8%', background: 'rgba(244,63,94,.22)' }} />
        <span className="orb" style={{ width: 520, height: 520, right: '-8%', top: '-10%', background: 'rgba(81,70,255,.34)', animationDelay: '-6s' }} />
        <span className="orb" style={{ width: 360, height: 360, left: '45%', top: '55%', background: 'rgba(34,211,238,.18)', animationDelay: '-3s' }} />
      </div>

      <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
        <ThemeToggle />
      </div>
      <Link to="/" className="absolute top-4 left-4 z-20 flex items-center gap-2 text-[12.5px] text-secondary hover:text-white transition-colors">
        <ShieldCheck size={16} className="text-indigo-300" /> EnvSync
      </Link>

      <main className="auth-stage">
        <section className="auth-card">
          <div className="auth-content">
            <div className="text-center mb-6">
              <span className="mx-auto grid place-items-center h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500/35 to-fuchsia-500/20 border border-white/15 text-indigo-200 mb-3">
                <Lock size={21} />
              </span>
              <h1 className="auth-title text-[34px] font-bold leading-none tracking-[-0.03em]" style={{ color: 'var(--text)' }}>
                Login
              </h1>
              <span className="auth-sub block mt-2 text-[11.5px] text-muted">
                Unlock your encrypted workspace
              </span>
            </div>

            <form onSubmit={onSubmit} className="w-full space-y-2.5">
              <div className="relative">
                <Mail size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  className="field pl-10 rounded-full"
                  type="email"
                  placeholder="Email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="relative">
                <KeyRound size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  className="field pl-10 pr-11 rounded-full"
                  type={reveal ? 'text' : 'password'}
                  placeholder="Master password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => !r)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-white transition-colors"
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                >
                  {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>

              {error ? (
                <p className="text-[11.5px] text-rose-400 px-2 leading-snug" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="flex items-center justify-between gap-2 px-2 pt-0.5 text-[11px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={11} /> Keys derived locally
                </span>
                <Link to="/register" className="text-indigo-300 hover:text-white transition-colors">
                  Forgot password?
                </Link>
              </div>

              <button type="submit" className="btn btn-primary w-full rounded-full h-[46px]" disabled={busy}>
                {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                <span>{busy ? 'Deriving keys…' : 'Login'}</span>
                {!busy ? <ArrowRight size={15} /> : null}
              </button>
            </form>

            <div className="w-full flex items-center gap-3 my-4">
              <span className="flex-1 h-px" style={{ background: 'var(--border)' }} />
              <p className="text-[10px] uppercase tracking-wider text-muted">or continue with</p>
              <span className="flex-1 h-px" style={{ background: 'var(--border)' }} />
            </div>

            <div className="flex justify-center gap-2">
              {[
                { label: 'G', title: 'Google (not configured)' },
                { label: 'GH', title: 'GitHub (not configured)' },
                { label: 'S', title: 'SSO (not configured)' },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  disabled
                  title={`${p.title} — OAuth is a prototype in this build`}
                  className="h-9 w-11 rounded-xl border hairline bg-white/[0.04] text-[11px] font-bold text-muted opacity-60 cursor-not-allowed"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <p className="mt-4 text-[11px] text-muted">
              No account?{' '}
              <Link to="/register" className="text-fuchsia-300 font-semibold hover:text-white transition-colors">
                Create one
              </Link>
            </p>

            <p className="mt-3 text-[10px] text-muted/80 text-center leading-relaxed inline-flex items-start gap-1.5">
              <User size={11} className="mt-0.5 shrink-0" />
              Your master password never leaves this device.
            </p>
          </div>
        </section>
      </main>
    </div>
  )
}
