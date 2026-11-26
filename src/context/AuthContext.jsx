import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api, getToken, setToken } from '../lib/api.js'
import { deriveSessionKeys } from '../lib/crypto.js'

const AuthContext = createContext(null)

/**
 * Session keys live in React memory only. They are never written to
 * localStorage, sessionStorage, IndexedDB or sent to the server.
 * A page reload therefore locks the vault and requires the master password.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [keys, setKeys] = useState(null)
  const [booting, setBooting] = useState(Boolean(getToken()))

  useEffect(() => {
    if (!getToken()) return
    api
      .me()
      .then(({ user: me }) => setUser(me))
      .catch(() => {
        setToken(null)
        setUser(null)
      })
      .finally(() => setBooting(false))
  }, [])

  const login = useCallback(async (email, masterPassword) => {
    const derived = await deriveSessionKeys(masterPassword, email)
    const { token, user: me } = await api.login({
      email,
      authVerifier: derived.authVerifier,
    })
    setToken(token)
    setUser(me)
    setKeys(derived)
    return me
  }, [])

  const register = useCallback(async ({ email, username, masterPassword }) => {
    const derived = await deriveSessionKeys(masterPassword, email)
    const { token, user: me } = await api.register({
      email,
      username,
      authVerifier: derived.authVerifier,
    })
    setToken(token)
    setUser(me)
    setKeys(derived)
    return me
  }, [])

  const unlock = useCallback(
    async (email, masterPassword) => {
      const derived = await deriveSessionKeys(masterPassword, email)
      const { token, user: me } = await api.login({
        email,
        authVerifier: derived.authVerifier,
      })
      setToken(token)
      setUser(me)
      setKeys(derived)
      return me
    },
    [],
  )

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setKeys(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      keys,
      booting,
      isAuthenticated: Boolean(user),
      isUnlocked: Boolean(user && keys),
      login,
      register,
      unlock,
      logout,
    }),
    [user, keys, booting, login, register, unlock, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
