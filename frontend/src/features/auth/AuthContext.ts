import { createContext, useContext } from 'react'
import type { AdminUser } from '../../services/auth-api'

export type AuthState = { status: 'loading' | 'anonymous' | 'error' } | { status: 'authenticated'; user: AdminUser }
type AuthContextValue = {
  state: AuthState
  refresh: () => void
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}
export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('The authentication provider is missing.')
  return auth
}
