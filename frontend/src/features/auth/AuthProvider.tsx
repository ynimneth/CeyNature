import { useCallback, useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { AuthContext, type AuthState } from './AuthContext'
import { AuthApiError, getCurrentUser, signIn, signOut } from '../../services/auth-api'

export function AuthProvider() {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const refresh = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt(value => value + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    getCurrentUser(controller.signal).then(user => {
      if (!controller.signal.aborted) setState({ status: 'authenticated', user })
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      setState({ status: error instanceof AuthApiError && error.status === 401 ? 'anonymous' : 'error' })
    })
    return () => controller.abort()
  }, [attempt])

  return <AuthContext.Provider value={{
    state,
    refresh,
    login: async (email, password) => {
      await signIn(email, password)
      const user = await getCurrentUser().catch(() => { throw new Error('Session verification failed.') })
      setState({ status: 'authenticated', user })
    },
    logout: async () => {
      await signOut()
      setState({ status: 'anonymous' })
    },
  }}><meta name="robots" content="noindex, nofollow" /><Outlet /></AuthContext.Provider>
}
