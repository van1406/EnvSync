import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  CheckCircle2,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  User,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import { useTheme } from '../context/ThemeContext.jsx'
import { useToast } from '../context/ToastContext.jsx'
import { Badge, Button, GlassCard, PageHeader, Select } from '../components/ui.jsx'
import { formatDate } from '../lib/format.js'

export default function Settings() {
  const { user, keys, logout } = useAuth()
  const { projects, environments, secrets, demoLoaded, loadDemo, clearDemo } = useWorkspace()
  const { theme, setTheme } = useTheme()
  const toast = useToast()
  const navigate = useNavigate()

  const [rotationDefault, setRotationDefault] = useState(
    () => Number(localStorage.getItem('envsync.rotationDays')) || 30,
  )
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    localStorage.setItem('envsync.rotationDays', String(rotationDefault))
  }, [rotationDefault])

  async function onDemo() {
    setBusy(true)
    try {
      await loadDemo()
      toast.success('Demo workspace reset with fresh sample data.')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Appearance, account and security configuration."
        icon={SettingsIcon}
      />

      <div className="grid lg:grid-cols-2 gap-4 items-start">
        {/* Appearance */}
        <GlassCard className="p-4 sm:p-5">
          <h2 className="text-[13.5px] font-bold mb-1">Appearance</h2>
          <p className="text-[11.5px] text-muted mb-3.5">
            Applies to every page, chart, modal and table. Your choice is saved on this device.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'auto', label: 'System', icon: Monitor },
            ].map(({ id, label, icon: Icon }) => {
              const active = theme === id
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    if (id === 'auto') {
                      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
                      setTheme(prefersDark ? 'dark' : 'light')
                    } else {
                      setTheme(id)
                    }
                    toast.info(`${label} theme applied.`)
                  }}
                  className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-colors ${
                    active
                      ? 'border-indigo-400/40 bg-indigo-500/12'
                      : 'hairline hover:bg-white/5'
                  }`}
                >
                  <Icon size={17} className={active ? 'text-indigo-300' : 'text-muted'} />
                  <span className="text-[11.5px] font-medium">{label}</span>
                </button>
              )
            })}
          </div>
          <p className="text-[10.5px] text-muted mt-2.5">
            "System" picks the matching theme once and remembers it.
          </p>
        </GlassCard>

        {/* Account */}
        <GlassCard className="p-4 sm:p-5">
          <h2 className="text-[13.5px] font-bold mb-1">Account</h2>
          <p className="text-[11.5px] text-muted mb-3.5">Session details for this workspace.</p>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 glass-soft px-3 py-2.5">
              <span className="text-[11.5px] text-muted inline-flex items-center gap-1.5"><User size={13} /> Display name</span>
              <span className="text-[12.5px] font-semibold truncate">{user?.username}</span>
            </div>
            <div className="flex items-center justify-between gap-3 glass-soft px-3 py-2.5">
              <span className="text-[11.5px] text-muted">Email</span>
              <span className="text-[12.5px] font-semibold truncate">{user?.email}</span>
            </div>
            <div className="flex items-center justify-between gap-3 glass-soft px-3 py-2.5">
              <span className="text-[11.5px] text-muted">Member since</span>
              <span className="text-[12.5px] font-semibold">{formatDate(user?.created_at)}</span>
            </div>
          </div>

          <div className="mt-3.5">
            <label className="label" htmlFor="rotation-default">Default rotation period for new secrets</label>
            <Select
              id="rotation-default"
              value={rotationDefault}
              onChange={(e) => setRotationDefault(Number(e.target.value))}
            >
              {[14, 30, 60, 90, 180].map((d) => (
                <option key={d} value={d}>{d} days</option>
              ))}
            </Select>
          </div>

          <Button
            variant="ghost"
            className="mt-3.5 w-full"
            onClick={() => {
              logout()
              navigate('/login', { replace: true })
            }}
          >
            <LogOut size={15} /> Lock vault & sign out
          </Button>
        </GlassCard>

        {/* Security */}
        <GlassCard className="p-4 sm:p-5">
          <h2 className="text-[13.5px] font-bold mb-1">Security architecture</h2>
          <p className="text-[11.5px] text-muted mb-3.5">
            What actually runs when you store a secret.
          </p>
          <div className="space-y-2.5">
            {[
              ['Encryption', 'AES-256-GCM, fresh 96-bit nonce per value', Lock],
              ['Key derivation', 'PBKDF2-SHA-256 · 210,000 iterations', KeyRound],
              ['Comparison', 'HMAC-SHA-256 with a separate derived key', Fingerprint],
              ['Key storage', 'Memory only — cleared on reload or sign out', ShieldCheck],
              ['Server sees', 'Ciphertext, nonce, fingerprint, metadata', ShieldCheck],
            ].map(([label, value, Icon]) => (
              <div key={label} className="flex items-start gap-2.5">
                <span className="grid place-items-center h-7 w-7 rounded-lg bg-emerald-400/10 border border-emerald-400/20 text-emerald-300 shrink-0 mt-0.5">
                  <Icon size={13} />
                </span>
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold">{label}</p>
                  <p className="text-[11.5px] text-secondary leading-snug">{value}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3.5 pt-3 border-t hairline flex flex-wrap items-center gap-2">
            <Badge tone="green" dot>Vault unlocked</Badge>
            <Badge tone="grey">Key ID {keys?.keyId}</Badge>
            <span className="text-[10.5px] text-muted">{secrets.length} secrets across {environments.length} environments</span>
          </div>
        </GlassCard>

        {/* Demo + workspace */}
        <GlassCard className="p-4 sm:p-5">
          <h2 className="text-[13.5px] font-bold mb-1">Sample workspace</h2>
          <p className="text-[11.5px] text-muted mb-3.5">
            The Payment Microservice demo is encrypted in memory with your session key, labelled
            everywhere, and never written to the database.
          </p>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge tone={demoLoaded ? 'violet' : 'grey'} dot>
              {demoLoaded ? 'Sample data active' : 'No sample data loaded'}
            </Badge>
            <span className="text-[10.5px] text-muted">{projects.length} projects · {secrets.length} secrets</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="ghost" onClick={onDemo} disabled={busy}>
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
              {demoLoaded ? 'Reset sample data' : 'Load sample data'}
            </Button>
            {demoLoaded ? (
              <Button
                variant="ghost"
                onClick={() => {
                  clearDemo()
                  toast.info('Sample data removed. Your real workspace is untouched.')
                }}
              >
                <Trash2 size={15} /> Remove sample
              </Button>
            ) : null}
          </div>

          <div className="mt-4 pt-3.5 border-t hairline">
            <p className="text-[11px] uppercase tracking-wider text-muted font-bold mb-2">Privacy</p>
            <ul className="space-y-1.5 text-[11.5px] text-secondary">
              <li className="flex items-start gap-1.5"><CheckCircle2 size={12} className="text-emerald-300 mt-0.5 shrink-0" /> Plaintext secrets are never transmitted.</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 size={12} className="text-emerald-300 mt-0.5 shrink-0" /> Secret values are never written to logs.</li>
              <li className="flex items-start gap-1.5"><CheckCircle2 size={12} className="text-emerald-300 mt-0.5 shrink-0" /> The master password is never stored anywhere.</li>
              <li className="flex items-start gap-1.5"><RotateCcw size={12} className="text-muted mt-0.5 shrink-0" /> There is no password reset: losing the master password loses access.</li>
            </ul>
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
