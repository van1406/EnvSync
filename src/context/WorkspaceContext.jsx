import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { api } from '../lib/api.js'
import { useAuth } from './AuthContext.jsx'
import { buildDemoWorkspace, isDemoId } from '../lib/demo.js'

const WorkspaceContext = createContext(null)

const EMPTY = { projects: [], environments: [], secrets: [], schemas: [], logs: [] }

export function WorkspaceProvider({ children }) {
  const { isAuthenticated, keys } = useAuth()
  const [data, setData] = useState(EMPTY)
  const [demo, setDemo] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refresh = useCallback(async () => {
    if (!isAuthenticated) {
      setData(EMPTY)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res = await api.getWorkspace()
      setData({
        projects: res.projects || [],
        environments: res.environments || [],
        secrets: res.secrets || [],
        schemas: res.schemas || [],
        logs: res.logs || [],
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    refresh()
  }, [refresh])

  useEffect(() => {
    if (!isAuthenticated) setDemo(null)
  }, [isAuthenticated])

  /* ---------------- demo workspace ---------------- */

  const loadDemo = useCallback(async () => {
    if (!keys) throw new Error('Unlock the vault first')
    const built = await buildDemoWorkspace(keys)
    setDemo(built)
    return built
  }, [keys])

  const clearDemo = useCallback(() => setDemo(null), [])

  /* ---------------- merged view ---------------- */

  const merged = useMemo(() => {
    if (!demo) return data
    return {
      projects: [...demo.projects, ...data.projects],
      environments: [...demo.environments, ...data.environments],
      secrets: [...demo.secrets, ...data.secrets],
      schemas: [...demo.schemas, ...data.schemas],
      logs: [...demo.logs, ...data.logs].sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at),
      ),
    }
  }, [data, demo])

  /* ---------------- local demo mutations ---------------- */

  const demoUpsertSecrets = useCallback((environmentId, incoming) => {
    setDemo((prev) => {
      if (!prev) return prev
      const stamp = new Date().toISOString()
      const kept = prev.secrets.filter((s) => s.environment_id !== environmentId)
      const replacedKeys = new Set(incoming.map((s) => s.key))
      const existing = prev.secrets.filter((s) => s.environment_id === environmentId)
      const next = [...kept]
      for (const [index, s] of incoming.entries()) {
        const prior = existing.find((e) => e.key === s.key)
        next.push({
          id: prior?.id || `demo-secret-${environmentId}-${s.key}-${index}`,
          environment_id: environmentId,
          key: s.key,
          ciphertext: s.ciphertext,
          iv: s.iv,
          alg: 'AES-256-GCM',
          fingerprint: s.fingerprint || null,
          rotation_days: s.rotationDays || prior?.rotation_days || 30,
          rotated_at: prior ? prior.rotated_at : stamp,
          updated_at: stamp,
        })
      }
      // remove demo secrets whose keys were replaced/removed
      const finalSecrets = next.filter(
        (s) => s.environment_id !== environmentId || replacedKeys.has(s.key),
      )
      return { ...prev, secrets: finalSecrets }
    })
  }, [])

  /* ---------------- project / environment actions ---------------- */

  const createProject = useCallback(
    async (payload) => {
      await api.createProject(payload)
      await refresh()
    },
    [refresh],
  )

  const updateProject = useCallback(
    async (id, payload) => {
      if (isDemoId(id)) {
        setDemo((prev) =>
          prev
            ? {
                ...prev,
                projects: prev.projects.map((p) => (p.id === id ? { ...p, ...payload } : p)),
              }
            : prev,
        )
        return
      }
      await api.updateProject(id, payload)
      await refresh()
    },
    [refresh],
  )

  const deleteProject = useCallback(
    async (id) => {
      if (isDemoId(id)) {
        setDemo((prev) => {
          if (!prev) return prev
          const envIds = new Set(
            prev.environments.filter((e) => e.project_id === id).map((e) => e.id),
          )
          return {
            ...prev,
            projects: prev.projects.filter((p) => p.id !== id),
            environments: prev.environments.filter((e) => e.project_id !== id),
            secrets: prev.secrets.filter((s) => !envIds.has(s.environment_id)),
            schemas: prev.schemas.filter((s) => s.project_id !== id),
            logs: prev.logs,
          }
        })
        return
      }
      await api.deleteProject(id)
      await refresh()
    },
    [refresh],
  )

  const createEnvironment = useCallback(
    async (projectId, name) => {
      if (isDemoId(projectId)) {
        const stamp = new Date().toISOString()
        setDemo((prev) =>
          prev
            ? {
                ...prev,
                environments: [
                  ...prev.environments,
                  {
                    id: `demo-env-${Date.now()}`,
                    project_id: projectId,
                    name,
                    created_at: stamp,
                  },
                ],
              }
            : prev,
        )
        return
      }
      await api.createEnvironment(projectId, { name })
      await refresh()
    },
    [refresh],
  )

  const deleteEnvironment = useCallback(
    async (id) => {
      if (isDemoId(id)) {
        setDemo((prev) =>
          prev
            ? {
                ...prev,
                environments: prev.environments.filter((e) => e.id !== id),
                secrets: prev.secrets.filter((s) => s.environment_id !== id),
              }
            : prev,
        )
        return
      }
      await api.deleteEnvironment(id)
      await refresh()
    },
    [refresh],
  )

  /* ---------------- secret actions ---------------- */

  const saveSecrets = useCallback(
    async (environmentId, secrets) => {
      if (isDemoId(environmentId)) {
        demoUpsertSecrets(environmentId, secrets)
        return { ok: true, demo: true }
      }
      const res = await api.putSecrets(environmentId, secrets)
      await refresh()
      return res
    },
    [demoUpsertSecrets, refresh],
  )

  const deleteSecret = useCallback(
    async (id) => {
      if (isDemoId(id)) {
        setDemo((prev) =>
          prev ? { ...prev, secrets: prev.secrets.filter((s) => s.id !== id) } : prev,
        )
        return
      }
      await api.deleteSecret(id)
      await refresh()
    },
    [refresh],
  )

  const saveSchema = useCallback(
    async (projectId, schema) => {
      if (isDemoId(projectId)) {
        setDemo((prev) => {
          if (!prev) return prev
          const rest = prev.schemas.filter((s) => s.project_id !== projectId)
          return {
            ...prev,
            schemas: [
              ...rest,
              { project_id: projectId, json: JSON.stringify(schema), updated_at: new Date().toISOString() },
            ],
          }
        })
        return
      }
      await api.putSchema(projectId, schema)
      await refresh()
    },
    [refresh],
  )

  const logEvent = useCallback(
    async (payload) => {
      if (isDemoId(payload.projectId)) return
      try {
        await api.log(payload)
        await refresh()
      } catch {
        /* logging must never break the primary action */
      }
    },
    [refresh],
  )

  const value = useMemo(
    () => ({
      ...merged,
      loading,
      error,
      refresh,
      demoLoaded: Boolean(demo),
      loadDemo,
      clearDemo,
      createProject,
      updateProject,
      deleteProject,
      createEnvironment,
      deleteEnvironment,
      saveSecrets,
      deleteSecret,
      saveSchema,
      logEvent,
    }),
    [
      merged,
      loading,
      error,
      refresh,
      demo,
      loadDemo,
      clearDemo,
      createProject,
      updateProject,
      deleteProject,
      createEnvironment,
      deleteEnvironment,
      saveSecrets,
      deleteSecret,
      saveSchema,
      logEvent,
    ],
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider')
  return ctx
}
