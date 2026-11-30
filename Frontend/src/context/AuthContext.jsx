import { useCallback, useEffect, useMemo, useState } from 'react'
import { getCurrentUser, loginRequest } from '../services/authService.js'
import { sessionStorageKey } from '../services/api.js'
import { AuthContext } from './authContext.js'

const readStoredSession = () => {
  try {
    const session = JSON.parse(sessionStorage.getItem(sessionStorageKey) || 'null')
    return typeof session?.token === 'string' ? session : null
  } catch {
    sessionStorage.removeItem(sessionStorageKey)
    return null
  }
}

export function AuthProvider({ children }) {
  const [storedSession] = useState(readStoredSession)
  const [status, setStatus] = useState(storedSession ? 'loading' : 'unauthenticated')
  const [session, setSession] = useState(null)
  const clearSession = useCallback(() => { sessionStorage.removeItem(sessionStorageKey); setSession(null); setStatus('unauthenticated') }, [])
  const persistSession = useCallback((nextSession) => { sessionStorage.setItem(sessionStorageKey, JSON.stringify(nextSession)); setSession(nextSession); setStatus('authenticated') }, [])

  useEffect(() => {
    let isMounted = true

    const validateStoredSession = async () => {
      if (!storedSession) return
      try {
        const user = await getCurrentUser()
        if (isMounted) persistSession({ token: storedSession.token, user })
      } catch {
        if (isMounted) clearSession()
      }
    }

    validateStoredSession()
    window.addEventListener('srms:session-expired', clearSession)
    return () => {
      isMounted = false
      window.removeEventListener('srms:session-expired', clearSession)
    }
  }, [clearSession, persistSession, storedSession])

  const login = useCallback(async (credentials) => {
    const nextSession = await loginRequest(credentials)
    persistSession(nextSession)
    return nextSession.user
  }, [persistSession])

  const value = useMemo(() => ({ status, isInitializing: status === 'loading', isAuthenticated: status === 'authenticated', user: session?.user || null, login, logout: clearSession }), [clearSession, login, session, status])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
