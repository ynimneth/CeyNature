import { useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import logo from '../../assets/brand/ceynature-monochrome-logo.png'
import { AuthApiError, type AdminRole } from '../../services/auth-api'
import { useAuth } from './AuthContext'
import { adminAccess } from './admin-access'

const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest'
const control = 'form-control ' + focus
const button = 'min-h-12 w-full bg-forest px-5 text-sm font-semibold text-ivory hover:bg-forest/90 disabled:cursor-wait disabled:opacity-70 ' + focus

function AdminPanel({ children }: { children: ReactNode }) {
  return <main className="grid min-h-screen place-items-center border-t-4 border-gold bg-ivory px-4 py-8 text-forest sm:px-8">
    <section className="w-full max-w-md border border-forest/20 bg-white p-6 shadow-sm sm:p-10" aria-labelledby="admin-heading">
      <img src={logo} alt="Ceynature Tours" className="mb-7 h-14 max-w-full object-contain object-left" />
      <h1 id="admin-heading" className="mb-7 font-display text-4xl">Admin Portal</h1>
      {children}
    </section>
  </main>
}

function SessionStatus({ failed }: { failed: boolean }) {
  const { refresh } = useAuth()
  return <AdminPanel>{failed
    ? <><p role="alert">Could not verify your session. Check your connection and try again.</p>
      <button type="button" className={button + ' mt-5'} onClick={refresh}>Retry</button></>
    : <p role="status">Checking your session…</p>}</AdminPanel>
}

export function AdminLoginPage() {
  const { state, login } = useAuth()
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (state.status === 'authenticated') return <Navigate to="/admin" replace />
  if (state.status === 'loading' || state.status === 'error') return <SessionStatus failed={state.status === 'error'} />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const fields = new FormData(form)
    setBusy(true)
    setError('')
    try {
      await login(String(fields.get('email')), String(fields.get('password')))
    } catch (failure) {
      const passwordField = form.elements.namedItem('password')
      if (passwordField instanceof HTMLInputElement) passwordField.value = ''
      setError(failure instanceof AuthApiError && [400, 401, 429].includes(failure.status)
        ? failure.message
        : 'Could not complete sign-in. Check your connection and browser cookie settings, then try again.')
    } finally {
      setBusy(false)
      setVisible(false)
    }
  }

  return <AdminPanel>
    <form className="grid gap-5" onSubmit={submit} aria-busy={busy}>
      <label className="field-label">Email
        <input className={control} name="email" type="email" autoComplete="username" maxLength={254} required />
      </label>
      <div className="grid gap-2">
        <label htmlFor="admin-password" className="field-label">Password</label>
        <div className="flex items-stretch gap-2">
          <input className={control + ' min-w-0'} id="admin-password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" required />
          <button className={'grid min-h-11 min-w-11 place-items-center border border-forest/30 ' + focus} type="button" aria-label="Show password" aria-pressed={visible} onClick={() => setVisible(value => !value)}>
            {visible ? <EyeOff aria-hidden="true" size={20} /> : <Eye aria-hidden="true" size={20} />}
          </button>
        </div>
      </div>
      {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
      <button className={button} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
  </AdminPanel>
}

export function ProtectedAdminRoute({ roles }: { roles: readonly AdminRole[] }) {
  const { state } = useAuth()
  const access = adminAccess(state, roles)
  if (access === 'allowed') return <Outlet />
  if (access === 'anonymous') return <Navigate to="/admin/login" replace />
  if (access === 'forbidden') return <AdminPanel><p role="alert">You do not have permission to view this page.</p></AdminPanel>
  return <SessionStatus failed={access === 'error'} />
}

export function AdminLandingPage() {
  const { state, logout } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (state.status !== 'authenticated') return null
  async function leave() {
    setBusy(true)
    setError('')
    try {
      await logout()
    } catch {
      setError('Could not sign out. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }
  return <AdminPanel>
    <p>Signed in as <strong>{state.user.name}</strong>.</p>
    <p className="mt-2">Role: {state.user.role}</p>
    <p className="my-6">The full dashboard is planned for Phase 04C.</p>
    {error && <p role="alert" className="mb-4 text-red-800">{error}</p>}
    <button className={button} type="button" disabled={busy} onClick={leave}>{busy ? 'Signing out…' : 'Sign out'}</button>
  </AdminPanel>
}
