import { useCallback } from 'react'
import { Link } from 'react-router-dom'
import { read } from '../../../services/admin-operations-api'
import { OperationsTitle } from '../operations/OperationsUI'
import { panel, primary, useTourRequest } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import { readable } from './business-fields'

type Breakdown = { _count: { _all: number } }
type BusinessDashboardData = {
  prelaunch: boolean
  activeCustomers: number
  inquiries: (Breakdown & { status: string })[]
  dueToday: number
  overdue: number
  suppliersByLifecycle: (Breakdown & { lifecycle: string })[]
  supplierVerification: (Breakdown & { verificationStatus: string })[]
  recent: { id: string; label: string; createdAt: string }[]
}
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Colombo' })
function Counts({ title, rows }: { title: string; rows: { name: string; count: number }[] }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  return <section className={panel + ' space-y-3'}>
    <h2 className="text-lg font-semibold">{title}</h2>
    {rows.length === 0 ? <p>No records to display.</p> : <dl className="space-y-3">
      {rows.map(row => <div key={row.name}>
        <div className="flex justify-between gap-3 text-sm"><dt>{readable(row.name)}</dt><dd>{row.count}</dd></div>
        <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-forest/10">
          <div className="h-full rounded-full bg-forest" style={{ width: (total ? row.count * 100 / total : 0) + '%' }} />
        </div>
      </div>)}
    </dl>}
  </section>
}

export function BusinessDashboard() {
  const load = useCallback((signal: AbortSignal) => read<BusinessDashboardData>('/admin/business/dashboard', signal), [])
  const result = useTourRequest(load)
  const data = result.data
  return <div className="space-y-4">
    <OperationsTitle title="Business dashboard"><button type="button" className={primary} onClick={result.retry}>Refresh</button></OperationsTitle>
    {result.error ? <RequestError message={result.error} retry={result.retry} /> : !data ? <p role="status">Loading business metrics…</p> : <>
      {data.prelaunch && <p className="rounded bg-amber-50 p-3 text-sm text-amber-950">PRELAUNCH. Commercial operations are disabled.</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {[['Active customers', data.activeCustomers, '/admin/customers'], ['Follow-ups due today', data.dueToday, '/admin/follow-ups?queue=today'],
          ['Overdue follow-ups', data.overdue, '/admin/follow-ups?queue=overdue']].map(([title, count, href]) =>
          <section key={title} className={panel}>
            <h2 className="font-semibold"><Link className="underline" to={String(href)}>{title}</Link></h2>
            <p className="mt-2 text-3xl tabular-nums">{count}</p>
          </section>)}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Counts title="Inquiry pipeline" rows={data.inquiries.map(row => ({ name: row.status, count: row._count._all }))} />
        <Counts title="Supplier lifecycle" rows={data.suppliersByLifecycle.map(row => ({ name: row.lifecycle, count: row._count._all }))} />
        <Counts title="Active supplier verification" rows={data.supplierVerification.map(row => ({ name: row.verificationStatus, count: row._count._all }))} />
        <section className={panel + ' space-y-3'}>
          <h2 className="text-lg font-semibold">Recent business activity</h2>
          {data.recent.length === 0 ? <p>No business activity recorded.</p> : <ul className="divide-y divide-forest/15">
            {data.recent.map(event => <li key={event.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span>{event.label}</span><time dateTime={event.createdAt} className="text-sm">{dates.format(new Date(event.createdAt))} SLST</time>
            </li>)}
          </ul>}
        </section>
      </div>
    </>}
  </div>
}
