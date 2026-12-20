import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LogOut, Menu, X } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { AdminSidebar } from './AdminSidebar'
import { useDashboard } from './useDashboard'
import { modules } from './content/content-fields'
import type { ContentKind } from '../../services/admin-content-api'

export type DashboardContext = ReturnType<typeof useDashboard>
const operations = {
  media: 'Media library', users: 'User management', 'audit-logs': 'Audit logs', password: 'Change password',
  business: 'Business dashboard', customers: 'Customers', inquiries: 'Inquiries', 'follow-ups': 'Follow-ups', suppliers: 'Suppliers',
}

export function AdminLayout() {
  const { state, logout } = useAuth()
  const dashboard = useDashboard()
  const { pathname } = useLocation()
  const resource = pathname.split('/')[2]
  const section = resource === 'tours' ? 'Tours'
    : Object.hasOwn(modules, resource) ? modules[resource as ContentKind].heading
    : Object.hasOwn(operations, resource) ? operations[resource as keyof typeof operations] : 'Dashboard'
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => { if (desktop.matches) dialog.current?.close() }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])

  if (state.status !== 'authenticated') return null
  const { user } = state
  const prelaunch = dashboard.state.status === 'ready' ? dashboard.state.data.system.prelaunch : undefined

  async function signOut() {
    setSigningOut(true)
    setLogoutError(false)
    try {
      await logout()
    } catch {
      setLogoutError(true)
    } finally {
      setSigningOut(false)
    }
  }

  function openDrawer() {
    dialog.current?.showModal()
    setDrawerOpen(true)
  }

  return <div className="workspace min-h-screen bg-ivory text-forest lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
    <title>{section + ' | Ceynature Tours Admin'}</title>
    <a className="skip-link" href="#admin-main">Skip to admin content</a>
    <aside className="hidden bg-forest text-ivory lg:block">
      <div className="sticky top-0 max-h-screen overflow-y-auto"><AdminSidebar role={user.role} /></div>
    </aside>
    <dialog ref={dialog} id="admin-drawer" aria-label="Admin navigation" onClose={() => {
      setDrawerOpen(false)
      if (trigger.current?.getClientRects().length) trigger.current.focus()
    }} onClick={event => { if (event.target === event.currentTarget) dialog.current?.close() }}
    className="fixed inset-0 m-0 h-[100dvh] max-h-none w-[min(17rem,90vw)] max-w-none overflow-y-auto bg-forest text-ivory backdrop:bg-black/50">
      <button type="button" aria-label="Close navigation" onClick={() => dialog.current?.close()}
        className="absolute right-2 top-2 grid size-11 place-items-center rounded hover:bg-ivory/10">
        <X aria-hidden="true" size={20} />
      </button>
      <AdminSidebar role={user.role} onNavigate={() => dialog.current?.close()} />
    </dialog>

    <div className="workspace-body min-w-0">
      <header className="border-b border-forest/15 bg-white px-3 sm:px-6">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-x-3 gap-y-1 py-2">
          <button type="button" ref={trigger} onClick={openDrawer} aria-label="Open navigation"
            aria-haspopup="dialog" aria-controls="admin-drawer" aria-expanded={drawerOpen}
            className="grid size-11 shrink-0 place-items-center rounded hover:bg-forest/5 lg:hidden">
            <Menu aria-hidden="true" size={21} />
          </button>
          <span className="mr-auto text-sm font-semibold">{section}</span>
          <span className="rounded bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-950">
            {prelaunch === true ? 'PRELAUNCH' : prelaunch === false ? 'Prelaunch inactive' : 'Mode unverified'}
          </span>
          <details className="group relative min-w-0">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded px-2 text-sm hover:bg-forest/5 [&::-webkit-details-marker]:hidden">
              <span className="avatar" aria-hidden="true">{user.name.slice(0, 1)}</span>
              <div className="min-w-0">
                <span className="block max-w-[8rem] truncate font-semibold sm:max-w-[12rem]">{user.name}</span>
                <span className="block text-xs text-forest/75">{user.role}</span>
              </div>
              <ChevronDown aria-hidden="true" size={16} className="shrink-0" />
            </summary>
            <div className="absolute right-0 z-10 w-48 max-w-[80vw] rounded border border-forest/15 bg-white p-2 shadow-sm">
              <p className="mobile-account px-2 py-2 text-sm font-semibold">{user.name} · {user.role}</p>
              <Link to="/admin/password" className="flex min-h-11 items-center rounded px-2 text-sm font-semibold hover:bg-forest/5">Change password</Link>
              <button type="button" onClick={signOut} disabled={signingOut} className="flex min-h-11 w-full items-center gap-2 rounded px-2 text-left text-sm font-semibold hover:bg-forest/5">
                <LogOut aria-hidden="true" size={17} /> {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
              {logoutError && <p className="px-2 text-xs text-red-800" role="alert">Sign-out failed. Try again.</p>}
            </div>
          </details>
        </div>
      </header>
      <main id="admin-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 xl:px-9">
        <Outlet context={dashboard} />
      </main>
    </div>
  </div>
}
