import { useCallback, useState, type FormEvent } from 'react'
import { searchDestinations, writeTour, type DayInput, type DestinationOption, type TourDetail } from '../../../services/admin-tour-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { action, input, panel, primary, tourMessage, useTourRequest, useUnsavedChanges } from './tour-helpers'
import { RequestError } from './tour-ui'
import { swapItineraryDays } from './tour-form-data'

type DraftDay = DayInput & { key: string; destinationName?: string; archivedDestination?: boolean }
function DestinationPicker({ day, select }: { day: DraftDay; select: (destination: DestinationOption | null) => void }) {
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState(false)
  const request = useCallback((signal: AbortSignal) => open ? searchDestinations(search, signal) : Promise.resolve([]), [open, search])
  const { data, error, retry } = useTourRequest(request)
  return <div className="space-y-2">
    <p className="break-words text-sm">Destination {day.destinationName ?? 'None'}{day.archivedDestination && ' (archived, retained)'}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={action} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close destination search' : 'Choose destination'}</button>
      {day.destinationId && <button type="button" className={action} onClick={() => select(null)}>Clear destination</button>}
    </div>
    {open && <div>
      <label className="field-label">Search destinations<input className={input} value={search} maxLength={100} onChange={e => setSearch(e.target.value)} /></label>
      {error ? <RequestError message={error} retry={retry} /> : !data ? <p role="status">Loading destinations…</p> :
        data.length ? <ul className="mt-2 max-h-48 overflow-auto rounded border border-forest/15">
          {data.map(destination => <li key={destination.id}>
            <button type="button" className="min-h-11 w-full break-words px-3 text-left text-sm hover:bg-forest/5" onClick={() => { select(destination); setOpen(false) }}>{destination.name}</button>
          </li>)}
        </ul> : <p>No available destinations match.</p>}
    </div>}
  </div>
}

function toDraft(tour: TourDetail): DraftDay[] {
  return tour.itineraryDays.map(day => ({
    id: day.id, key: day.id, title: day.title, description: day.description,
    destinationId: day.destinationId, activities: day.activities, illustrativeAccommodation: day.illustrativeAccommodation,
    destinationName: day.destination?.name, archivedDestination: day.destination?.publicationStatus === 'ARCHIVED',
  }))
}

export function ItineraryEditor({ tour, saved }: { tour: TourDetail; saved: (result: TourDetail) => void }) {
  const { refresh } = useAuth()
  const [days, setDays] = useState(() => toDraft(tour))
  const [removedIds, setRemoved] = useState<string[]>([])
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useUnsavedChanges(dirty)

  function replace(index: number, changes: Partial<DraftDay>) {
    setDirty(true)
    setDays(days.map((day, position) => position === index ? { ...day, ...changes } : day))
  }
  function move(index: number, step: number) {
    const target = index + step
    setDirty(true)
    setDays(swapItineraryDays(days, index, target))
    setNotice('Day ' + (index + 1) + ' moved to position ' + (target + 1) + '.')
  }
  function remove(index: number) {
    if (!window.confirm('Remove this itinerary day when you save?')) return
    const id = days[index].id
    if (id) setRemoved([...removedIds, id])
    setDays(days.filter((_day, position) => position !== index))
    setDirty(true)
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || !dirty) return
    const form = new FormData(event.currentTarget)
    const ordered = days.map(({ id, title, description, destinationId, illustrativeAccommodation }, index) => ({
      id, title, description, destinationId, illustrativeAccommodation: illustrativeAccommodation?.trim() || null,
      activities: String(form.get('activities-' + index) ?? '').split(/\r?\n/).map(value => value.trim()).filter(Boolean),
    }))
    setBusy(true)
    setError('')
    try {
      const updated = await writeTour('/' + tour.id + '/itinerary', 'PUT', { version: tour.updatedAt, days: ordered, removedIds })
      setDays(toDraft(updated))
      setRemoved([])
      setDirty(false)
      setNotice('Itinerary saved.')
      saved(updated)
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.status === 401) refresh()
      else setError(tourMessage(failure))
    } finally { setBusy(false) }
  }

  return <form onSubmit={submit} className="space-y-4">
    <h2 className="text-xl font-semibold">Itinerary</h2>
    {days.length !== tour.durationDays && <p className="rounded bg-amber-50 p-3 text-sm text-amber-950">
      This draft has {days.length} itinerary days and a saved duration of {tour.durationDays} days.
    </p>}
    <fieldset disabled={busy} className="space-y-4">
      <legend className="sr-only">Itinerary days</legend>
      {days.map((day, index) => <fieldset className={panel + ' grid gap-3'} key={day.key}>
        <legend className="px-1 font-semibold">Day {index + 1}</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={action} aria-label={'Move day ' + (index + 1) + ' up'} disabled={!index} onClick={() => move(index, -1)}>Move up</button>
          <button type="button" className={action} aria-label={'Move day ' + (index + 1) + ' down'} disabled={index === days.length - 1} onClick={() => move(index, 1)}>Move down</button>
          <button type="button" className={action} aria-label={'Remove day ' + (index + 1)} onClick={() => remove(index)}>Remove</button>
        </div>
        <label className="field-label">Day title<input className={input} required maxLength={160} value={day.title} onChange={e => replace(index, { title: e.target.value })} /></label>
        <label className="field-label">Day description<textarea aria-label="Day description" className={input} rows={3} maxLength={4000} required value={day.description} onChange={e => replace(index, { description: e.target.value })} /></label>
        <DestinationPicker day={day} select={destination => replace(index, {
          destinationId: destination?.id ?? null, destinationName: destination?.name, archivedDestination: false,
        })} />
        <label className="field-label">Activities (one per line)<textarea className={input} rows={3} name={'activities-' + index} defaultValue={day.activities.join('\n')} onChange={() => setDirty(true)} /></label>
        <label className="field-label">Illustrative accommodation<input className={input} maxLength={300} value={day.illustrativeAccommodation ?? ''} onChange={e => replace(index, { illustrativeAccommodation: e.target.value })} /></label>
      </fieldset>)}
      <button type="button" className={action} disabled={days.length >= 60} onClick={() => {
        setDirty(true)
        setDays([...days, { key: crypto.randomUUID(), title: '', description: '', destinationId: null, activities: [], illustrativeAccommodation: null }])
      }}>Add day</button>
    </fieldset>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <RequestError message={error} />}
    <button className={primary} disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save itinerary'}</button>
  </form>
}
