import type { AdminRole } from '../../services/auth-api'
import type { AuthState } from './AuthContext'

export function adminAccess(state: AuthState, roles: readonly AdminRole[]) {
  if (state.status !== 'authenticated') return state.status
  return roles.includes(state.user.role) ? 'allowed' : 'forbidden'
}
