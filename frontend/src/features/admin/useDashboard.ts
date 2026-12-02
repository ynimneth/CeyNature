import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext'
import { AuthApiError } from '../../services/auth-api'
import { fetchDashboard, type Dashboard } from '../../services/admin-api'

type DashboardState =
  | { status: 'loading' }
  | { status: 'ready'; data: Dashboard }
  | { status: 'forbidden' | 'unavailable' | 'invalid' }

export function useDashboard() {
  const { refresh } = useAuth()
  const [state, setState] = useState<DashboardState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    fetchDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ status: 'ready', data })
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return
      if (error instanceof AuthApiError && error.status === 401) {
        refresh()
      } else if (error instanceof AuthApiError && error.status === 403) {
        setState({ status: 'forbidden' })
      } else {
        setState({ status: error instanceof TypeError || error instanceof AuthApiError ? 'unavailable' : 'invalid' })
      }
    })
    return () => controller.abort()
  }, [attempt, refresh])

  return { state, reload: () => { setState({ status: 'loading' }); setAttempt(value => value + 1) } }
}
