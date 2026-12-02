import { useCallback, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { getAdminTour, writeTour, type TourDetail } from '../../../services/admin-tour-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { CoverPicker } from '../operations/CoverPicker'
import { imageUrl } from '../../../services/admin-operations-api'
import { ItineraryEditor } from './ItineraryEditor'
import { TourForm } from './TourForm'
import { action, formatDate, panel, tourMessage, useTourRequest } from './tour-helpers'
import { RequestError, Status, TourHeading } from './tour-ui'

export function TourCreatePage() {
  return <><TourHeading title="Create tour" eyebrow="New draft" /><TourForm /></>
}

export function TourRecordPage({ mode }: { mode: 'detail' | 'edit' | 'preview' }) {
  const { id = '' } = useParams()
  const request = useCallback((signal: AbortSignal) => getAdminTour(id, mode === 'preview', signal), [id, mode])
  const { data, error, retry } = useTourRequest(request)
  if (error) return <><TourHeading title="Tour unavailable" eyebrow="Tour record" /><RequestError message={error} retry={retry} /></>
  if (!data) return <p role="status">Loading tour…</p>
  return <TourRecord key={mode + ':' + id} initial={data} mode={mode} />
}

function TourRecord({ initial, mode }: { initial: TourDetail; mode: 'detail' | 'edit' | 'preview' }) {
  const { state, refresh } = useAuth()
  const location = useLocation()
  const [tour, setTour] = useState(initial)
  const [message, setMessage] = useState(typeof location.state?.message === 'string' ? location.state.message : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const owner = state.status === 'authenticated' && state.user.role === 'OWNER'
  const draft = tour.publicationStatus === 'DRAFT'
  const preview = mode === 'preview'
  const base = '/admin/tours/' + tour.id

  async function transition() {
    if (busy) return
    if (draft && !window.confirm('Archive this tour? Its content and itinerary will be preserved.')) return
    setBusy(true)
    setError('')
    try {
      const result = await writeTour('/' + tour.id + (draft ? '/archive' : '/restore'), 'POST', { version: tour.updatedAt })
      setTour(result)
      setMessage(draft ? 'Tour archived.' : 'Tour restored to draft.')
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.status === 401) refresh()
      else setError(tourMessage(failure))
    } finally { setBusy(false) }
  }

  return <>
    <TourHeading title={tour.title} eyebrow={preview ? 'Preview' : mode === 'edit' ? 'Edit draft' : 'Tour details'}>
      <Link className={action} to={mode === 'detail' ? '/admin/tours' : base}>{mode === 'detail' ? 'Back to tours' : 'Tour details'}</Link>
      {!preview && <Link className={action} to={base + '/preview'}>Preview</Link>}
      {mode === 'detail' && draft && <Link className={action} to={base + '/edit'}>Edit draft</Link>}
      {mode === 'detail' && owner && tour.publicationStatus !== 'PUBLISHED' &&
        <button type="button" className={action} disabled={busy} onClick={transition}>{draft ? 'Archive tour' : 'Restore to draft'}</button>}
    </TourHeading>
    {preview && <p className="mb-4 rounded bg-amber-50 p-3 font-semibold text-amber-950">Draft Preview — Internal Use Only</p>}
    {message && <p role="status" className="mb-4 rounded bg-emerald-50 p-3 text-emerald-950">{message}</p>}
    {error && <RequestError message={error} retry={undefined} />}
    {mode === 'edit' ? draft ? <div className="space-y-7">
      <TourForm tour={tour} saved={result => { setTour(result); setMessage('Tour changes saved.') }} />
      <CoverPicker kind="tours" id={tour.id} version={tour.updatedAt} current={tour.coverMediaId}
        saved={result=>setTour(current=>({...current,...result}))}/>
      <ItineraryEditor tour={tour} saved={setTour} />
    </div> : <RequestError message="Only draft tours can be edited." /> : <TourContent tour={tour} preview={preview} />}
  </>
}

function TourContent({ tour, preview }: { tour: TourDetail; preview: boolean }) {
  const destinationNames = [...new Set(tour.itineraryDays.flatMap(day => day.destination ? [day.destination.name] : []))]
  const media = [tour.coverImage, ...tour.galleryImages].filter(Boolean)
  return <div className="space-y-4 break-words">
    {tour.coverMediaId&&<img crossOrigin="use-credentials" src={imageUrl(tour.coverMediaId,'display')} alt="Managed tour cover" className="max-h-96 max-w-full object-contain"/>}
    <section className={panel} aria-label="General details">
      <div className="mb-3 flex flex-wrap items-center gap-2"><Status value={tour.publicationStatus} />
        <p className="text-sm">{tour.category} · {tour.travelStyle} · {tour.durationDays} days / {tour.durationNights} nights</p>
      </div>
      <p className="font-semibold">{tour.shortDescription}</p>
      <p className="mt-2 whitespace-pre-wrap">{tour.detailedDescription}</p>
      <p className="mt-3 text-sm"><strong>Destinations:</strong> {destinationNames.join(', ') || 'None assigned'}</p>
      {!preview && <p className="mt-3 text-xs">Code {tour.code} · Slug {tour.slug} · Created {formatDate(tour.createdAt)} · Updated {formatDate(tour.updatedAt)}</p>}
      {media.length > 0 && <p className="mt-3 text-xs">Existing image references: {media.join(', ')}</p>}
    </section>
    <div className="grid gap-4 md:grid-cols-3">
      {(['highlights', 'inclusions', 'exclusions'] as const).map(key => <section className={panel} key={key}>
        <h2 className="font-semibold capitalize">{key}</h2>
        {tour[key].length ? <ul className="mt-2 list-disc pl-5 text-sm">{tour[key].map((item, index) => <li key={index}>{item}</li>)}</ul>
          : <p className="mt-2 text-sm">None entered.</p>}
      </section>)}
    </div>
    <section className={panel}>
      <h2 className="text-lg font-semibold">Day-by-day itinerary</h2>
      {tour.itineraryDays.length === 0 && <p className="mt-2">No itinerary days yet.</p>}
      <ol className="divide-y divide-forest/15">
        {tour.itineraryDays.map(day => <li className="py-3" key={day.id}>
          <h3 className="font-semibold">Day {day.dayNumber} · {day.title}</h3>
          {day.destination && <p className="text-sm">{day.destination.name}{day.destination.publicationStatus === 'ARCHIVED' && ' (archived)'}</p>}
          <p className="mt-1 whitespace-pre-wrap text-sm">{day.description}</p>
          {day.activities.length > 0 && <ul className="mt-1 list-disc pl-5 text-sm">{day.activities.map((item, index) => <li key={index}>{item}</li>)}</ul>}
          {day.illustrativeAccommodation && <p className="mt-1 text-sm">Illustrative accommodation: {day.illustrativeAccommodation}</p>}
        </li>)}
      </ol>
    </section>
  </div>
}
