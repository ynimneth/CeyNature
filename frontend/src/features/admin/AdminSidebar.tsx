import { LayoutDashboard, Map, MapPin, Compass, BookOpen, Users, ScrollText, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import logo from '../../assets/brand/ceynature-white-logo-dark-background.png'
import type { AdminRole } from '../../services/auth-api'

const content = [
  { label: 'Destinations', icon: MapPin, path: 'destinations' },
  { label: 'Experiences', icon: Compass, path: 'experiences' }, { label: 'Travel Journal', icon: BookOpen, path: 'journal' },
]
const administration = [
  { label: 'User Management', icon: Users }, { label: 'Audit Logs', icon: ScrollText },
  { label: 'Settings', icon: Settings },
]

function UpcomingLinks({ title, items }: { title: string; items: typeof administration }) {
  return <div className="mt-8">
    <h2 className="px-3 text-xs font-semibold tracking-wide text-ivory/75">{title}</h2>
    <ul className="mt-2">
      {items.map(({ label, icon: Icon }) => <li key={label} className="flex min-h-10 items-center gap-3 px-3 text-sm text-ivory/80">
        <Icon aria-hidden="true" size={17} className="shrink-0" />
        <span className="mr-auto">{label}</span><span className="text-[0.6875rem] text-ivory/75">Soon</span>
      </li>)}
    </ul>
  </div>
}

export function AdminSidebar({ role, onNavigate }: { role: AdminRole; onNavigate?: () => void }) {
  return <div className="px-5 pb-7 pt-6">
    <img src={logo} alt="Ceynature Tours" className="mb-4 h-14 w-auto max-w-full object-contain object-left" />
    <p className="border-b border-ivory/20 pb-5 text-sm font-semibold text-ivory">Admin Workspace</p>
    <nav aria-label="Admin navigation" className="mt-6">
      <h2 className="px-3 text-xs font-semibold tracking-wide text-ivory/75">Workspace</h2>
      <NavLink end to="/admin" onClick={onNavigate} className={({ isActive }) =>
        'mt-2 flex min-h-11 items-center gap-3 rounded px-3 text-sm font-semibold focus-visible:outline-gold ' +
        (isActive ? 'border-l-2 border-gold bg-ivory/15 text-white' : 'text-ivory hover:bg-ivory/10')
      }><LayoutDashboard aria-hidden="true" size={18} /> Dashboard</NavLink>
      <NavLink to="/admin/tours" onClick={onNavigate} className={({ isActive }) =>
        'mt-2 flex min-h-11 items-center gap-3 rounded px-3 text-sm font-semibold focus-visible:outline-gold ' +
        (isActive ? 'border-l-2 border-gold bg-ivory/15 text-white' : 'text-ivory hover:bg-ivory/10')
      }><Map aria-hidden="true" size={18} /> Tours</NavLink>
      <h2 className="mt-8 px-3 text-xs font-semibold tracking-wide text-ivory/75">Content Management</h2>
      {content.map(({ label, path, icon: Icon }) => <NavLink key={path} to={'/admin/' + path} onClick={onNavigate}
        className={({ isActive }) => 'mt-2 flex min-h-11 items-center gap-3 rounded px-3 text-sm font-semibold focus-visible:outline-gold ' +
          (isActive ? 'border-l-2 border-gold bg-ivory/15 text-white' : 'text-ivory hover:bg-ivory/10')}>
        <Icon aria-hidden="true" size={18} /> {label}
      </NavLink>)}
      {role === 'OWNER' && <UpcomingLinks title="Administration" items={administration} />}
    </nav>
  </div>
}
