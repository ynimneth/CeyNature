import { LayoutDashboard, Map, MapPin, Compass, BookOpen, Users, ScrollText, Settings, Images, Building2, ClipboardList, ListTodo } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import logo from '../../assets/brand/ceynature-white-logo-dark-background.png'
import type { AdminRole } from '../../services/auth-api'

const content = [
  { label: 'Destinations', icon: MapPin, path: 'destinations' },
  { label: 'Experiences', icon: Compass, path: 'experiences' }, { label: 'Travel Journal', icon: BookOpen, path: 'journal' },
  { label: 'Media library', icon: Images, path: 'media' },
]
const administration = [
  { label: 'User management', icon: Users, path: 'users' }, { label: 'Audit logs', icon: ScrollText, path: 'audit-logs' },
]
const business = [
  { label: 'Business dashboard', icon: LayoutDashboard, path: 'business' },
  { label: 'Customers', icon: Users, path: 'customers' },
  { label: 'Inquiries', icon: ClipboardList, path: 'inquiries' },
  { label: 'Follow-ups', icon: ListTodo, path: 'follow-ups' },
  { label: 'Suppliers', icon: Building2, path: 'suppliers' },
]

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
      {role !== 'EDITOR' && <div>
        <h2 className="mt-8 px-3 text-xs font-semibold tracking-wide text-ivory/75">Business</h2>
        {business.map(({ label, path, icon: Icon }) => <NavLink key={path} to={'/admin/' + path} onClick={onNavigate}
          className={({ isActive }) => 'mt-2 flex min-h-11 items-center gap-3 rounded px-3 text-sm font-semibold focus-visible:outline-gold ' +
            (isActive ? 'border-l-2 border-gold bg-ivory/15 text-white' : 'text-ivory hover:bg-ivory/10')}>
          <Icon aria-hidden="true" size={18}/> {label}
        </NavLink>)}
      </div>}
      {role==='OWNER'&&<div>
        <h2 className="mt-8 px-3 text-xs font-semibold tracking-wide text-ivory/75">Administration</h2>
        {administration.map(({label,path,icon:Icon})=><NavLink key={path} to={'/admin/'+path} onClick={onNavigate}
          className={({isActive})=>'mt-2 flex min-h-11 items-center gap-3 rounded px-3 text-sm font-semibold focus-visible:outline-gold '+
            (isActive?'border-l-2 border-gold bg-ivory/15 text-white':'text-ivory hover:bg-ivory/10')}>
          <Icon aria-hidden="true" size={18}/> {label}
        </NavLink>)}
        <p className="mt-2 flex min-h-10 items-center gap-3 px-3 text-sm text-ivory/80">
          <Settings aria-hidden="true" size={17}/> Settings <span className="ml-auto text-xs">Soon</span>
        </p>
      </div>}
    </nav>
  </div>
}
