import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listContent, type ContentKind } from '../../../services/admin-content-api'
import { formatDate, input, panel, primary, useTourRequest } from '../tours/tour-helpers'
import { RequestError, Status } from '../tours/tour-ui'
import { modules } from './content-fields'

export function ContentList({ kind }: { kind: ContentKind }) {
  const config = modules[kind]
  const base = '/admin/' + kind
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const [status, setStatus] = useState('')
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
    return listContent(kind, query, signal)
  }, [kind, page, sort, term, status, category])
  const { data, error, retry } = useTourRequest(request)

  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-3xl sm:text-4xl">{config.heading}</h1>
      <Link className={primary} to={base + '/new'}>Create {config.singular}</Link>
    </header>
    <section className={panel + ' grid gap-3 sm:grid-cols-2 xl:grid-cols-4'} aria-label="Content filters">
      <label className="field-label">Search<input className={input} maxLength={100} value={search} onChange={e => setSearch(e.target.value)} /></label>
      <label className="field-label">Status<select aria-label="Status" className={input} value={status} onChange={e => { setPage(1); setStatus(e.target.value) }}>
        <option value="">All statuses</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option><option value="PUBLISHED">Published</option>
      </select></label>
      <label className="field-label">{kind === 'destinations' ? 'Region' : 'Category'}
        <input className={input} maxLength={100} value={category} onChange={e => { setPage(1); setCategory(e.target.value) }} />
      </label>
      <label className="field-label">Sort<select aria-label="Sort" className={input} value={sort} onChange={e => { setPage(1); setSort(e.target.value) }}>
        <option value="updated">Recently updated</option><option value="title">Alphabetical</option>
      </select></label>
      <button className={primary + ' justify-self-start'} type="button" onClick={() => {
        setSearch(''); setTerm(''); setStatus(''); setCategory(''); setSort('updated'); setPage(1)
      }}>Clear filters</button>
    </section>
    {error ? <RequestError message={error} retry={retry} /> : !data ? <p role="status">Loading content…</p> :
      <section className={panel} aria-label="Content results">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p role="status">{data.meta.total} matching records</p><button className={primary} type="button" onClick={retry}>Refresh</button>
        </div>
        {data.data.length === 0 ? <p className="mt-4">No records match your filters on this page.</p> :
          <ul className="mt-3 divide-y divide-forest/15">
            {data.data.map(record => <li key={record.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0 break-words">
                <Link className="font-semibold underline" to={base + '/' + record.id}>{record.label}</Link>
                <p className="text-sm">{record.category} · Updated {formatDate(record.updatedAt)}</p>
                {record.itineraryCount !== undefined && <p className="text-sm">{record.itineraryCount} itinerary links</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Status value={record.publicationStatus} />
                {record.publicationStatus === 'DRAFT' && <Link className={primary} to={base + '/' + record.id + '/edit'}>Edit<span className="sr-only"> {record.label}</span></Link>}
              </div>
            </li>)}
          </ul>}
        <nav aria-label="Content pages" className="mt-3 flex flex-wrap items-center gap-2">
          <button className={primary} type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {Math.max(data.meta.totalPages, 1)}</span>
          <button className={primary} type="button" disabled={page >= data.meta.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      </section>}
  </div>
}
