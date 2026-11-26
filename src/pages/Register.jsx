import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()

  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (!username.trim()) return setError('Choose a display name.')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid email address.')
    if (password.length < 10) return setError('Use at least 10 characters for your master password.')
    if (password !== confirm) return setError('The two passwords do not match.')

    setBusy(true)
    try {
      await register({ email: email.trim(), username: username.trim(), masterPassword: password })
      toast.success('Account created. Your vault is ready.')
      navigate('/app', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen">
      <div className="app-backdrop">
        <span className="orb" style={{ width: 460, height: 460, left: '-6%', top: '-8%', background: 'rgba(79,124,255,.34)' }} />
        <span className="orb" style={{ width: 520, height: 520, right: '-10%', bottom: '-10%', background: 'rgba(168,85,247,.3)', animationDelay: '-7s' }} />
      </div>

      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>
      <Link to="/" className="absolute top-4 left-4 z-20 flex items-center gap-2 text-[12.5px] text-secondary hover:text-white transition-colors">
        <ShieldCheck size={16} className="text-indigo-300" /> EnvSync
      </Link>

      <main className="auth-stage py-16">
        <section className="auth-card">
          <div className="auth-content">
            <div className="text-center mb-4">
              <span className="mx-auto grid place-items-center h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500/35 to-fuchsia-500/20 border border-white/15 text-indigo-200 mb-2.5">
                <Lock size={19} />
              </span>
              <h1 className="auth-title text-[30px] font-bold leading-none tracking-[-0.03em]" style={{ color: 'var(--text)' }}>
                Create vault
              </h1>
              <span className="auth-sub block mt-1.5 text-[11px] text-muted">
                One password protects every secret
              </span>
            </div>

            <form onSubmit={onSubmit} className="w-full space-y-2">
              <div className="relative">
                <User size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  className="field pl-10 rounded-full"
                  placeholder="Display name"
                  autoComplete="nickname"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>

              <div className="relative">
                <Mail size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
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
                <KeyRound size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  className="field pl-10 pr-11 rounded-full"
                  type={reveal ? 'text' : 'password'}
                  placeholder="Master password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => !r)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted hover:text-white transition-colors"
                  aria-label={reveal ? 'Hide password' : 'Show password'}
                >
                  {reveal ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>

              <div className="relative">
                <ShieldCheck size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                <input
                  className="field pl-10 rounded-full"
                  type={reveal ? 'text' : 'password'}
                  placeholder="Confirm master password"
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>

              {error ? (
                <p className="text-[11px] text-rose-400 px-2 leading-snug" role="alert">
                  {error}
                </p>
              ) : (
                <p className="text-[10px] text-muted px-2 leading-relaxed">
                  There is no password reset: your master password derives the encryption key.
                </p>
              )}

              <button type="submit" className="btn btn-primary w-full rounded-full h-[44px]" disabled={busy}>
                {busy ? <Loader2 size={15} className="animate-spin" /> : null}
                <span>{busy ? 'Creating encrypted vault…' : 'Create account'}</span>
                {!busy ? <ArrowRight size={15} /> : null}
              </button>
            </form>

            <p className="mt-4 text-[11px] text-muted">
              Already registered?{' '}
              <Link to="/login" className="text-fuchsia-300 font-semibold hover:text-white transition-colors">
                Sign in
              </Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  )
}
