import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listAdminTours, type TourStatus } from '../../../services/admin-tour-api'
import { action, formatDate, input, panel, primary, useTourRequest } from './tour-helpers'
import { RequestError, Status, TourHeading } from './tour-ui'

export function TourListPage() {
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [status, setStatus] = useState<TourStatus | ''>('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('updated')
  const [page, setPage] = useState(1)
  useEffect(() => {
    const timer = window.setTimeout(() => { setPage(1); setTerm(search.trim()) }, 250)
    return () => window.clearTimeout(timer)
  }, [search])
  const request = useCallback((signal: AbortSignal) => {
    const query = new URLSearchParams({ page: String(page), sort })
    if (term) query.set('search', term)
    if (status) query.set('status', status)
    if (category) query.set('category', category)
    return listAdminTours(query.toString(), signal)
  }, [page, term, status, category, sort])
  const { data, error, retry } = useTourRequest(request)

  return <>
    <TourHeading title="Tour management"><Link to="/admin/tours/new" className={primary}>Create tour</Link></TourHeading>
    <section className={panel + ' mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4'} aria-label="Tour filters">
      <label className="field-label">Search<input className={input} value={search} maxLength={100} placeholder="Title, slug or code" onChange={e => setSearch(e.target.value)} /></label>
      <label className="field-label">Status<select aria-label="Status" className={input} value={status} onChange={e => { setPage(1); setStatus(e.target.value as TourStatus | '') }}>
        <option value="">All statuses</option><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option>
      </select></label>
      <label className="field-label">Category<input className={input} value={category} maxLength={100} onChange={e => { setPage(1); setCategory(e.target.value) }} /></label>
      <label className="field-label">Sort<select aria-label="Sort" className={input} value={sort} onChange={e => { setPage(1); setSort(e.target.value) }}>
        <option value="updated">Recently updated</option><option value="title">Title</option><option value="duration">Shortest duration</option>
      </select></label>
    </section>
    {error ? <RequestError message={error} retry={retry} /> : !data ? <p role="status">Loading tours…</p> : <section className={panel} aria-label="Tour results">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p role="status">{data.meta.total} matching {data.meta.total === 1 ? 'tour' : 'tours'}</p>
        <button type="button" className={action} onClick={retry}>Refresh</button>
      </div>
      {!data.data.length ? <p>No tours match your filters on this page.</p> : <ul className="divide-y divide-forest/15">
        {data.data.map(tour => <li key={tour.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0">
            <Link className="break-words font-semibold underline" to={'/admin/tours/' + tour.id}>{tour.title}</Link>
            <p className="mt-1 break-words text-sm">{tour.code} · {tour.category} · {tour.durationDays} days / {tour.durationNights} nights</p>
            <p className="mt-1 text-xs text-forest/75">{tour._count.itineraryDays} itinerary days · Updated {formatDate(tour.updatedAt)}</p>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            <Status value={tour.publicationStatus} />
            {tour.publicationStatus === 'DRAFT' && <Link className={action} to={'/admin/tours/' + tour.id + '/edit'}>Edit<span className="sr-only"> {tour.title}</span></Link>}
          </div>
        </li>)}
      </ul>}
      <nav aria-label="Tour pages" className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={action} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span className="text-sm">Page {page} of {Math.max(data.meta.totalPages, 1)}</span>
        <button type="button" className={action} disabled={page >= data.meta.totalPages} onClick={() => setPage(page + 1)}>Next</button>
      </nav>
    </section>}
  </>
}
