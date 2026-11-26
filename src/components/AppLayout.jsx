import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  Bell,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  Database,
  Fingerprint,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Radar,
  ScanSearch,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  User,
  Vault,
  X,
  KeyRound,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useWorkspace } from '../context/WorkspaceContext.jsx'
import ThemeToggle from './ThemeToggle.jsx'
import Unlock from '../pages/Unlock.jsx'
import { relativeTime } from '../lib/format.js'
import { fingerprintGroups, rotationState } from '../lib/insights.js'

const NAV = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/projects', label: 'Projects', icon: FolderKanban },
  { to: '/app/environments', label: 'Environments', icon: Network },
  { to: '/app/vault', label: 'Secret Vault', icon: Vault },
  { to: '/app/drift', label: 'Drift Detection', icon: Radar },
  { to: '/app/fingerprint', label: 'Fingerprint', icon: Fingerprint },
  { to: '/app/leaks', label: 'Leak Guardian', icon: ShieldAlert },
  { to: '/app/schema', label: 'Schema Validator', icon: ShieldCheck },
  { to: '/app/rotation', label: 'Rotation Monitor', icon: KeyRound },
  { to: '/app/logs', label: 'Activity Logs', icon: Activity },
  { to: '/app/settings', label: 'Settings', icon: Settings },
]

function Brand({ collapsed }) {
  return (
    <Link to="/app" className="flex items-center gap-2.5 px-1.5 mb-6 min-w-0">
      <span className="relative grid place-items-center h-9 w-9 rounded-xl bg-gradient-to-br from-cyan-400/90 via-indigo-500 to-fuchsia-500 text-white shadow-glow shrink-0">
        <ShieldCheck size={18} />
      </span>
      {!collapsed ? (
        <span className="min-w-0">
          <span className="block text-[15px] font-extrabold tracking-tight leading-none">EnvSync</span>
          <span className="block text-[10px] text-muted tracking-[0.16em] uppercase mt-1">
            Zero-knowledge
          </span>
        </span>
      ) : null}
    </Link>
  )
}

function NavItems({ collapsed, onNavigate }) {
  return (
    <nav className="flex flex-col">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          title={collapsed ? label : undefined}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          <Icon size={18} />
          {!collapsed ? <span className="truncate">{label}</span> : null}
        </NavLink>
      ))}
    </nav>
  )
}

export default function AppLayout() {
  const { user, isUnlocked, logout } = useAuth()
  const { projects, environments, secrets, logs } = useWorkspace()
  const navigate = useNavigate()
  const location = useLocation()

  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('envsync.sidebar') === '1')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [panel, setPanel] = useState(null) // 'notifications' | 'profile' | 'workspace'
  const shellRef = useRef(null)

  useEffect(() => {
    localStorage.setItem('envsync.sidebar', collapsed ? '1' : '0')
  }, [collapsed])

  useEffect(() => {
    setDrawerOpen(false)
    setSearchOpen(false)
    setPanel(null)
  }, [location.pathname])

  useEffect(() => {
    const onClick = (e) => {
      if (shellRef.current && !shellRef.current.contains(e.target)) setPanel(null)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  /* ---------- derived alerts / notifications ---------- */
  const notifications = useMemo(() => {
    const items = []

    for (const project of projects) {
      for (const group of fingerprintGroups(project.id, environments, secrets)) {
        if (!group.consistent && group.populated > 1) {
          items.push({
            id: `fp-${project.id}-${group.key}`,
            tone: 'amber',
            title: 'Fingerprint mismatch',
            body: `${group.key} differs across environments in ${project.name}`,
            to: '/app/fingerprint',
            at: null,
          })
        }
      }
    }

    for (const secret of secrets) {
      const state = rotationState(secret)
      if (state.overdue) {
        const env = environments.find((e) => e.id === secret.environment_id)
        items.push({
          id: `rot-${secret.id}`,
          tone: 'red',
          title: 'Rotation overdue',
          body: `${secret.key} in ${env?.name || 'environment'} is ${Math.abs(state.remaining)}d overdue`,
          to: '/app/rotation',
          at: secret.updated_at,
        })
      }
    }

    for (const log of logs.slice(0, 40)) {
      if (/leak/i.test(log.type) || log.severity === 'critical') {
        items.push({
          id: `log-${log.id}`,
          tone: 'red',
          title: 'Potential secret leak',
          body: log.message,
          to: '/app/leaks',
          at: log.created_at,
        })
      }
    }

    return items.slice(0, 8)
  }, [projects, environments, secrets, logs])

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    const pages = NAV.filter((n) => n.label.toLowerCase().includes(q)).map((n) => ({
      type: 'Page',
      label: n.label,
      to: n.to,
    }))
    const projectHits = projects
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((p) => ({ type: 'Project', label: p.name, to: `/app/environments?project=${p.id}` }))
    const secretHits = [...new Set(secrets.map((s) => s.key))]
      .filter((k) => k.toLowerCase().includes(q))
      .slice(0, 5)
      .map((k) => ({ type: 'Variable', label: k, to: '/app/vault' }))
    return [...pages, ...projectHits, ...secretHits].slice(0, 8)
  }, [search, projects, secrets])

  /* ---------- locked vault ---------- */
  if (!isUnlocked) {
    return <Unlock />
  }

  const activeProject = projects.find((p) =>
    location.search.includes(p.id) || location.pathname.includes(p.id),
  )

  return (
    <div className="min-h-screen flex" ref={shellRef}>
      <div className="app-backdrop">
        <span className="orb" style={{ width: 420, height: 420, left: '-8%', top: '12%', background: 'rgba(79,124,255,.35)' }} />
        <span className="orb" style={{ width: 360, height: 360, right: '-6%', top: '58%', background: 'rgba(168,85,247,.3)', animationDelay: '-4s' }} />
      </div>

      {/* Desktop sidebar */}
      <aside className={`sidebar hidden lg:flex flex-col ${collapsed ? 'collapsed' : ''}`}>
        <Brand collapsed={collapsed} />
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <NavItems collapsed={collapsed} />
        </div>
        <div className="pt-3 mt-3 border-t hairline">
          <div className={`flex items-center gap-2.5 px-1.5 ${collapsed ? 'justify-center' : ''}`}>
            <span className="grid place-items-center h-8 w-8 rounded-lg bg-emerald-400/10 border border-emerald-400/25 text-emerald-300 shrink-0">
              <ShieldCheck size={15} />
            </span>
            {!collapsed ? (
              <div className="min-w-0">
                <p className="text-[11.5px] font-semibold leading-tight">Vault unlocked</p>
                <p className="text-[10px] text-muted leading-tight mt-0.5">Keys held in memory only</p>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            className={`nav-link mt-2 w-full ${collapsed ? 'justify-center' : ''}`}
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
            {!collapsed ? <span>Collapse</span> : null}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <div className={`drawer-scrim lg:hidden ${drawerOpen ? 'open' : ''}`} onClick={() => setDrawerOpen(false)} />
      <aside className={`mobile-drawer lg:hidden ${drawerOpen ? 'open' : ''}`}>
        <div className="flex items-center justify-between mb-4">
          <Brand collapsed={false} />
          <button type="button" className="icon-btn" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
            <X size={17} />
          </button>
        </div>
        <NavItems collapsed={false} onNavigate={() => setDrawerOpen(false)} />
      </aside>

      {/* Main column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b hairline backdrop-blur-xl" style={{ background: 'var(--panel)' }}>
          <div className="h-16 px-3 sm:px-5 flex items-center gap-2.5">
            <button
              type="button"
              className="icon-btn lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={18} />
            </button>

            {/* search */}
            <div className="relative flex-1 min-w-0 max-w-md">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
              <input
                className="field w-full pl-9 h-10 text-[13px]"
                placeholder="Search projects, variables, pages…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setSearchOpen(true)
                }}
                onFocus={() => setSearchOpen(true)}
                aria-label="Search"
              />
              {searchOpen && search.trim() ? (
                <div className="absolute top-12 left-0 right-0 glass-strong p-2 z-50 max-h-80 overflow-y-auto">
                  {searchResults.length ? (
                    searchResults.map((r) => (
                      <button
                        key={`${r.type}-${r.label}-${r.to}`}
                        type="button"
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg hover:bg-white/5 text-left"
                        onClick={() => {
                          navigate(r.to)
                          setSearch('')
                          setSearchOpen(false)
                        }}
                      >
                        <span className="text-[13px] truncate">{r.label}</span>
                        <span className="text-[10px] uppercase tracking-wider text-muted shrink-0">{r.type}</span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-4 text-[12.5px] text-muted">No matches found.</p>
                  )}
                </div>
              ) : null}
            </div>

            <div className="flex-1" />

            <span className="hidden md:inline-flex shrink-0">
              <Link to="/app/leaks" className="badge badge-violet items-center gap-2">
                <Radar size={12} /> Demo workspace
              </Link>
            </span>

            <span className="shrink-0"><ThemeToggle /></span>

            {/* workspace selector */}
            <div className="relative hidden xl:block">
              <button
                type="button"
                className="btn btn-ghost h-10 px-3 max-w-[190px]"
                onClick={() => setPanel(panel === 'workspace' ? null : 'workspace')}
              >
                <Database size={14} />
                <span className="truncate">{activeProject?.name || 'Workspace'}</span>
                <ChevronDown size={14} />
              </button>
              {panel === 'workspace' ? (
                <div className="absolute right-0 top-12 w-64 glass-strong p-2 z-50">
                  <p className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-muted">Projects</p>
                  {projects.length ? (
                    projects.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          navigate(`/app/environments?project=${p.id}`)
                          setPanel(null)
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-[13px] truncate"
                      >
                        {p.name}
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-3 text-[12px] text-muted">No projects yet</p>
                  )}
                </div>
              ) : null}
            </div>

            {/* notifications */}
            <div className="relative shrink-0">
              <button
                type="button"
                className="icon-btn relative"
                onClick={() => setPanel(panel === 'notifications' ? null : 'notifications')}
                aria-label={`Notifications (${notifications.length})`}
              >
                <Bell size={17} />
                {notifications.length ? (
                  <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold grid place-items-center">
                    {notifications.length}
                  </span>
                ) : null}
              </button>
              {panel === 'notifications' ? (
                <div className="absolute right-0 top-12 w-[320px] max-w-[calc(100vw-24px)] glass-strong p-2 z-50 max-h-96 overflow-y-auto">
                  {notifications.length ? (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-white/5 flex gap-2.5"
                        onClick={() => {
                          navigate(n.to)
                          setPanel(null)
                        }}
                      >
                        <AlertTriangle
                          size={15}
                          className={n.tone === 'red' ? 'text-rose-400 mt-0.5 shrink-0' : 'text-amber-400 mt-0.5 shrink-0'}
                        />
                        <span className="min-w-0">
                          <span className="block text-[12.5px] font-semibold">{n.title}</span>
                          <span className="block text-[11.5px] text-secondary leading-snug mt-0.5">{n.body}</span>
                          {n.at ? (
                            <span className="block text-[10.5px] text-muted mt-1">{relativeTime(n.at)}</span>
                          ) : null}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="px-3 py-6 text-[12.5px] text-muted text-center">
                      No alerts. All environments look clean.
                    </p>
                  )}
                </div>
              ) : null}
            </div>

            {/* profile */}
            <div className="relative shrink-0">
              <button
                type="button"
                className="flex items-center gap-2 h-10 pl-1.5 pr-2 rounded-xl border hairline hover:bg-white/5 transition-colors"
                onClick={() => setPanel(panel === 'profile' ? null : 'profile')}
                aria-label="User menu"
              >
                <span className="grid place-items-center h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 to-fuchsia-500 text-white text-[12px] font-bold">
                  {(user?.username || 'U').slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:block text-[12.5px] font-semibold max-w-[110px] truncate">
                  {user?.username}
                </span>
                <ChevronDown size={13} className="text-muted" />
              </button>
              {panel === 'profile' ? (
                <div className="absolute right-0 top-12 w-60 glass-strong p-2 z-50">
                  <div className="px-3 py-2.5 border-b hairline mb-1">
                    <p className="text-[13px] font-semibold truncate">{user?.username}</p>
                    <p className="text-[11.5px] text-muted truncate">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 text-[13px]"
                    onClick={() => {
                      navigate('/app/settings')
                      setPanel(null)
                    }}
                  >
                    <User size={15} /> Account & security
                  </button>
                  <button
                    type="button"
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-rose-500/10 text-rose-300 text-[13px]"
                    onClick={() => {
                      logout()
                      navigate('/login')
                    }}
                  >
                    <LogOut size={15} /> Lock & sign out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-5 xl:p-7 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>

        <footer className="px-5 py-4 border-t hairline text-[11.5px] text-muted flex flex-wrap gap-x-4 gap-y-1 justify-between">
          <span>EnvSync · secrets encrypted in your browser with AES-256-GCM</span>
          <span>Plaintext secrets never leave this device</span>
        </footer>
      </div>
    </div>
  )
}
