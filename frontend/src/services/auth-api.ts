export type AdminRole = 'OWNER' | 'ADMIN' | 'EDITOR'
export type AdminUser = { id: string; name: string; email: string; role: AdminRole }
export const adminApiBase = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV
  ? `http://${window.location.hostname}:4000/api/v1`
  : '/api/v1')

export class AuthApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${adminApiBase}/auth/${path}`, { ...init, credentials: 'include', cache: 'no-store' })
  const body = await response.json() as { success: true; data: T } | { success: false; error: { message: string } }
  if (!response.ok || !body.success) {
    throw new AuthApiError(response.status, !body.success ? body.error.message : 'Authentication is unavailable.')
  }
  return body.data
}

export const getCurrentUser = (signal?: AbortSignal) => request<AdminUser>('me', { signal })
export const getCsrfToken = () => request<{ token: string }>('csrf')
export const signIn = (email: string, password: string) => request<AdminUser>('login', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Auth-Intent': 'login' },
  body: JSON.stringify({ email, password }),
})

export async function signOut() {
  const headers: Record<string, string> = {}
  try {
    const { token } = await getCsrfToken()
    headers['X-CSRF-Token'] = token
  } catch (error) {
    if (!(error instanceof AuthApiError) || error.status !== 401) throw error
  }
  await request('logout', { method: 'POST', headers })
}
