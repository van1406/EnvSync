import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import AppLayout from './components/AppLayout.jsx'
import Landing from './pages/Landing.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Unlock from './pages/Unlock.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Projects from './pages/Projects.jsx'
import Environments from './pages/Environments.jsx'
import SecretVault from './pages/SecretVault.jsx'
import DriftDetection from './pages/DriftDetection.jsx'
import Fingerprint from './pages/Fingerprint.jsx'
import LeakGuardian from './pages/LeakGuardian.jsx'
import SchemaValidator from './pages/SchemaValidator.jsx'
import RotationMonitor from './pages/RotationMonitor.jsx'
import ActivityLogs from './pages/ActivityLogs.jsx'
import Settings from './pages/Settings.jsx'
import NotFound from './pages/NotFound.jsx'

function RequireAuth({ children }) {
  const { isAuthenticated, booting } = useAuth()
  const location = useLocation()

  if (booting) {
    return (
      <div className="min-h-screen grid place-items-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-white/15 border-t-indigo-400 animate-spin" />
          <p className="text-xs text-muted tracking-widest uppercase">Unlocking EnvSync</p>
        </div>
      </div>
    )
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return children
}

export default function App() {
  return (
    <ThemeProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route
          path="/app/*"
          element={
            <RequireAuth>
              <AppLayout />
            </RequireAuth>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="projects" element={<Projects />} />
          <Route path="environments" element={<Environments />} />
          <Route path="vault" element={<SecretVault />} />
          <Route path="drift" element={<DriftDetection />} />
          <Route path="fingerprint" element={<Fingerprint />} />
          <Route path="leaks" element={<LeakGuardian />} />
          <Route path="schema" element={<SchemaValidator />} />
          <Route path="rotation" element={<RotationMonitor />} />
          <Route path="logs" element={<ActivityLogs />} />
          <Route path="settings" element={<Settings />} />
          <Route path="unlock" element={<Unlock />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </ThemeProvider>
  )
}
