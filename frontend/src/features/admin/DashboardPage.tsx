import { animate } from 'motion/mini'
import { ArrowUpRight, BookOpen, Compass, Map, MapPin, RefreshCw } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import type { Dashboard } from '../../services/admin-api'
import type { DashboardContext } from './AdminLayout'
import { action as adminAction } from './tours/tour-helpers'

function revealMetrics(element: HTMLElement | null) {
  if (!element || !window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return
  const animation = animate(element, { transform: ['translateY(6px)', 'translateY(0)'] }, { duration: 0.25 })
  return () => animation.cancel()
}

const collections = [
  { key: 'tours', label: 'Tours', icon: Map },
  { key: 'destinations', label: 'Destinations', icon: MapPin },
  { key: 'experiences', label: 'Experiences', icon: Compass },
  { key: 'journalPosts', label: 'Journal posts', icon: BookOpen },
] as const
const surface = 'workspace-panel rounded-lg border border-forest/15 bg-white'
const action = adminAction + ' gap-2'
const number = new Intl.NumberFormat()
const date = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function ContentOverview({ content }: { content: Dashboard['content'] }) {
  return <section className={surface + ' p-4 sm:p-5'} aria-labelledby="overview-title">
    <h2 id="overview-title" className="text-lg font-semibold">Content overview</h2>
    <dl className="mt-3 divide-y divide-forest/10">
      {collections.map(({ key, label }) => {
        const { draft, published, archived, total } = content[key]
        return <div key={key} className="py-3">
          <dt className="text-sm font-semibold">{label}</dt>
          <dd className="mt-1">
            {total > 0 && <div className="mb-2 flex h-2 overflow-hidden rounded-full bg-forest/10" aria-hidden="true">
              <div className="bg-gold" style={{ width: `${draft / total * 100}%` }} />
              <div className="bg-forest" style={{ width: `${published / total * 100}%` }} />
              <div className="bg-stone-400" style={{ width: `${archived / total * 100}%` }} />
            </div>}
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-forest/80">
              <span>{number.format(draft)} draft</span><span>{number.format(published)} published</span><span>{number.format(archived)} archived</span>
            </p>
          </dd>
        </div>
      })}
    </dl>
    {collections.every(({ key }) => content[key].total === 0) && <p className="text-sm text-forest/80">No content records available.</p>}
  </section>
}

function RecentActivity({ activity }: { activity: NonNullable<Dashboard['recentActivity']> }) {
  return <section className={surface + ' p-4 sm:p-5'} aria-labelledby="activity-title">
    <h2 id="activity-title" className="text-lg font-semibold">Recent administrative activity</h2>
    {activity.length > 0 ? <ul className="mt-3 divide-y divide-forest/10">
      {activity.map(({ label, timestamp }, index) => <li className="py-2.5" key={`${timestamp}-${index}`}>
        <p className="text-sm font-medium">{label}</p>
        <time className="text-xs text-forest/75" dateTime={timestamp}>{date.format(new Date(timestamp))}</time>
      </li>)}
    </ul> : <p className="mt-3 text-sm text-forest/80">No administrative activity available.</p>}
  </section>
}

function SystemStatus({ state }: Pick<DashboardContext, 'state'>) {
  const data = state.status === 'ready' ? state.data : undefined
  const apiStatus = data ? 'Available' : state.status === 'loading' ? 'Checking' :
    state.status === 'unavailable' ? 'Unavailable' : state.status === 'invalid' ? 'Invalid response' : 'Access denied'
  return <section className={surface + ' p-4 sm:p-5'} aria-labelledby="system-title">
    <h2 id="system-title" className="text-lg font-semibold">System status</h2>
    <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 text-sm">
      <dt>Backend API</dt><dd className="text-right font-semibold">{apiStatus}</dd>
      <dt>Database</dt><dd className="text-right font-semibold">{data ? 'Connected' : 'Unknown'}</dd>
      <dt>Prelaunch mode</dt><dd className="text-right font-semibold">{data ? (data.system.prelaunch ? 'Active' : 'Inactive') : 'Unknown'}</dd>
      <dt>Dashboard data</dt><dd className="text-right font-semibold">{data ? 'Retrieved' : state.status === 'loading' ? 'Loading' : 'Unavailable'}</dd>
    </dl>
    {data && <p className="mt-3 text-xs text-forest/75">Updated <time dateTime={data.generatedAt}>{date.format(new Date(data.generatedAt))}</time></p>}
  </section>
}

export function DashboardPage() {
  const { state, reload } = useOutletContext<DashboardContext>()
  const { state: auth } = useAuth()
  if (auth.status !== 'authenticated') return null
  const data = state.status === 'ready' ? state.data : undefined

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-3xl sm:text-4xl">Dashboard</h1>
        <p className="mt-2 break-words text-sm text-forest/80">Welcome back, {auth.user.name}.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={reload} disabled={state.status === 'loading'} className={action}>
          <RefreshCw aria-hidden="true" size={16} /> Refresh data
        </button>
        <Link to="/" className={action}><ArrowUpRight aria-hidden="true" size={17} /> View public site</Link>
      </div>
    </header>

    {data?.system.prelaunch && <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-950">
      Prelaunch mode is active. Commercial operations remain disabled.
    </p>}

    {state.status === 'loading' && <section aria-label="Content statistics">
      <p role="status" className="mb-3 text-sm">Loading dashboard data…</p>
      <div aria-hidden="true" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {collections.map(({ key }) => <div key={key} className={surface + ' h-28 bg-white/70'} />)}
      </div>
    </section>}

    {data?.media && <section className="grid gap-3 sm:grid-cols-2" aria-label="Administration statistics">
      <article className={surface + ' p-4'}>
        <Link to="/admin/media" className="font-semibold underline">Media library</Link>
        <p className="mt-1 text-sm">{data.media.active} active · {data.media.archived} archived</p>
      </article>
      {data.users&&<article className={surface + ' p-4'}>
        <Link to="/admin/users" className="font-semibold underline">User management</Link>
        <p className="mt-1 text-sm">{data.users.active} active · {data.users.disabled} disabled</p>
      </article>}
    </section>}

    {state.status !== 'loading' && !data && <div className={surface + ' p-4'}>
      <p role="alert" className="mb-3 text-sm font-semibold text-red-800">
        {state.status === 'forbidden' ? 'You do not have permission to view this dashboard.' : 'Dashboard information could not be retrieved.'}
      </p>
      <button type="button" onClick={reload} className={action}>Retry</button>
    </div>}

    {data && <section ref={revealMetrics} aria-label="Content statistics" className="metrics grid grid-cols-2 gap-3 xl:grid-cols-4">
      {collections.map(({ key, label, icon: Icon }) => <article className={surface + ' min-w-0 p-3 sm:p-4'} key={key}>
        <Icon aria-hidden="true" size={19} className="metric-icon" />
        <h2 className="text-sm font-semibold">{key === 'tours' ? <Link className="underline underline-offset-2" to="/admin/tours">{label}</Link> : label}</h2>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{number.format(data.content[key].total)} <span className="text-xs font-normal text-forest/75">total</span></p>
        <p className="mt-1 text-xs text-forest/80">{number.format(data.content[key].published)} published</p>
      </article>)}
    </section>}

    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
      {data && <ContentOverview content={data.content} />}
      <div className="grid gap-4">
        <SystemStatus state={state} />
        {data?.permissions.canViewAuditActivity && data.recentActivity && <RecentActivity activity={data.recentActivity} />}
      </div>
    </div>
  </div>
}
