import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react'

const ToastContext = createContext(null)

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info,
}

const COLORS = {
  success: 'text-emerald-400',
  error: 'text-rose-400',
  warning: 'text-amber-400',
  info: 'text-sky-400',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const counter = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (message, kind = 'info', title) => {
      counter.current += 1
      const id = counter.current
      setToasts((list) => [...list.slice(-3), { id, message, kind, title }])
      window.setTimeout(() => dismiss(id), 4200)
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      push,
      success: (m, t) => push(m, 'success', t),
      error: (m, t) => push(m, 'error', t),
      warning: (m, t) => push(m, 'warning', t),
      info: (m, t) => push(m, 'info', t),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-5 right-4 sm:right-6 z-[100] flex flex-col gap-2.5 pointer-events-none">
        {toasts.map((toast) => {
          const Icon = ICONS[toast.kind] || Info
          return (
            <div key={toast.id} className="toast pointer-events-auto">
              <Icon size={17} className={`mt-0.5 shrink-0 ${COLORS[toast.kind]}`} />
              <div className="flex-1 min-w-0">
                {toast.title ? (
                  <p className="font-semibold text-[13px] mb-0.5">{toast.title}</p>
                ) : null}
                <p className="text-[12.5px] leading-snug text-secondary break-words">{toast.message}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(toast.id)}
                className="text-muted hover:text-white transition-colors shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
