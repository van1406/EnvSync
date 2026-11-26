import { X, ShieldCheck } from 'lucide-react'
import { useEffect } from 'react'

export function GlassCard({ children, className = '', hover = false, ...rest }) {
  return (
    <div
      className={`glass ${hover ? 'glass-hover' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}

export function Button({ variant = 'primary', className = '', children, ...rest }) {
  const map = {
    primary: 'btn-primary',
    ghost: 'btn-ghost',
    danger: 'btn-danger',
  }
  return (
    <button className={`btn ${map[variant] || map.primary} ${className}`} {...rest}>
      {children}
    </button>
  )
}

export function Badge({ tone = 'grey', children, className = '', dot = false }) {
  return (
    <span className={`badge badge-${tone} ${className}`}>
      {dot ? <span className="h-1.5 w-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  )
}

export function Field({ label, hint, className = '', id, ...rest }) {
  const inputId = id || `field-${label?.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <div className={className}>
      {label ? (
        <label className="label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <input id={inputId} className="field" {...rest} />
    </div>
  )
}

export function Select({ label, children, className = '', id, ...rest }) {
  const inputId = id || `select-${label?.replace(/\s+/g, '-').toLowerCase()}`
  return (
    <div className={className}>
      {label ? (
        <label className="label" htmlFor={inputId}>
          {label}
        </label>
      ) : null}
      <select id={inputId} className="field" {...rest}>
        {children}
      </select>
    </div>
  )
}

export function PageHeader({ title, subtitle, icon: Icon, actions }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
      <div className="flex items-start gap-3.5">
        {Icon ? (
          <span className="grid place-items-center h-11 w-11 rounded-xl glass-soft text-indigo-300 shrink-0">
            <Icon size={20} />
          </span>
        ) : null}
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight leading-tight">{title}</h1>
          {subtitle ? <p className="text-[13px] text-secondary mt-1">{subtitle}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  )
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'violet', className = '' }) {
  const tones = {
    violet: 'from-violet-500/20 to-indigo-500/5 text-violet-300',
    cyan: 'from-cyan-400/20 to-sky-500/5 text-cyan-300',
    rose: 'from-rose-500/20 to-pink-500/5 text-rose-300',
    emerald: 'from-emerald-400/20 to-teal-500/5 text-emerald-300',
    amber: 'from-amber-400/20 to-orange-500/5 text-amber-300',
  }
  return (
    <GlassCard className={`p-4 sm:p-5 relative overflow-hidden ${className}`} hover>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.08em] font-bold text-muted">{label}</p>
          <p className="text-2xl sm:text-[27px] font-extrabold mt-2 leading-none tabular-nums">{value}</p>
          {sub ? <p className="text-[11.5px] text-secondary mt-2 leading-snug">{sub}</p> : null}
        </div>
        {Icon ? (
          <span
            className={`grid place-items-center h-10 w-10 rounded-xl bg-gradient-to-br border border-white/10 shrink-0 ${tones[tone]}`}
          >
            <Icon size={18} />
          </span>
        ) : null}
      </div>
    </GlassCard>
  )
}

export function EmptyState({ icon: Icon = ShieldCheck, title, description, action }) {
  return (
    <div className="glass p-10 sm:p-14 text-center">
      <span className="mx-auto grid place-items-center h-14 w-14 rounded-2xl bg-indigo-500/10 border border-indigo-400/20 text-indigo-300 mb-4">
        <Icon size={24} />
      </span>
      <h3 className="text-base font-semibold">{title}</h3>
      {description ? (
        <p className="text-[13px] text-secondary mt-2 max-w-md mx-auto leading-relaxed">{description}</p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center gap-2.5">{action}</div> : null}
    </div>
  )
}

export function Modal({ open, onClose, title, subtitle, children, footer, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div
      className="modal-scrim"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={`modal-panel ${maxWidth}`}>
        <div className="flex items-start justify-between gap-4 p-5 border-b hairline">
          <div className="min-w-0">
            <h2 className="text-base font-bold">{title}</h2>
            {subtitle ? <p className="text-[12.5px] text-secondary mt-1">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn shrink-0" onClick={onClose} aria-label="Close dialog">
            <X size={16} />
          </button>
        </div>
        <div className="p-5">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2.5 p-4 border-t hairline">{footer}</div> : null}
      </div>
    </div>
  )
}

export function ProgressBar({ value, tone = 'violet', className = '' }) {
  const tones = {
    violet: 'from-indigo-500 to-fuchsia-500',
    green: 'from-emerald-400 to-teal-500',
    amber: 'from-amber-400 to-orange-500',
    red: 'from-rose-500 to-red-500',
    cyan: 'from-cyan-400 to-sky-500',
  }
  return (
    <div className={`h-1.5 rounded-full bg-white/10 overflow-hidden ${className}`}>
      <div
        className={`h-full rounded-full bg-gradient-to-r ${tones[tone]} transition-all duration-500`}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  )
}

export function SectionTitle({ title, action, description }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-3.5">
      <div>
        <h3 className="text-sm font-bold tracking-tight">{title}</h3>
        {description ? <p className="text-[12px] text-muted mt-0.5">{description}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function SampleBadge() {
  return (
    <Badge tone="violet" dot>
      Sample data
    </Badge>
  )
}
