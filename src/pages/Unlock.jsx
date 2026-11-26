import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, Loader2, Lock, LogOut, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

/**
 * Shown when a session token exists but the derived keys do not, which happens
 * after every page reload because keys are never persisted.
 */
export default function Unlock() {
  const { user, unlock, logout } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onSubmit(e) {
    e.preventDefault()
    setError('')
    if (!password) return setError('Enter your master password.')
    setBusy(true)
    try {
      await unlock(user.email, password)
      setPassword('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative min-h-screen grid place-items-center p-4">
      <div className="app-backdrop">
        <span className="orb" style={{ width: 480, height: 480, left: '-8%', top: '10%', background: 'rgba(79,124,255,.32)' }} />
        <span className="orb" style={{ width: 420, height: 420, right: '-6%', bottom: '-6%', background: 'rgba(168,85,247,.28)', animationDelay: '-5s' }} />
      </div>

      <div className="absolute top-4 right-4 z-20">
        <ThemeToggle />
      </div>

      <div className="glass-strong w-full max-w-md p-6 sm:p-8 relative z-10">
        <div className="flex flex-col items-center text-center mb-6">
          <span className="grid place-items-center h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500/35 to-fuchsia-500/20 border border-white/15 text-indigo-200 mb-3">
            <Lock size={21} />
          </span>
          <h1 className="text-xl font-bold">Unlock your vault</h1>
          <p className="text-[12.5px] text-secondary mt-1.5 leading-relaxed">
            Encryption keys live only in memory. Enter the master password for{' '}
            <span className="text-[color:var(--text)] font-semibold">{user?.email}</span> to derive them again.
          </p>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div className="relative">
            <KeyRound size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
            <input
              className="field pl-10 pr-11 rounded-xl"
              type={reveal ? 'text' : 'password'}
              placeholder="Master password"
              autoFocus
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

          {error ? <p className="text-[12px] text-rose-400" role="alert">{error}</p> : null}

          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />}
            {busy ? 'Deriving keys…' : 'Unlock vault'}
          </button>
        </form>

        <button
          type="button"
          className="btn btn-ghost w-full mt-2.5"
          onClick={() => {
            logout()
            navigate('/login', { replace: true })
          }}
        >
          <LogOut size={15} /> Sign out instead
        </button>

        <p className="text-[10.5px] text-muted text-center mt-4 leading-relaxed">
          The password is used locally to derive AES-256-GCM and HMAC keys. Nothing is transmitted.
        </p>
      </div>
    </div>
  )
}
