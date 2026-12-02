import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { writeTour, type TourDetail, type TourFields } from '../../../services/admin-tour-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { action, input, panel, primary, tourMessage, useUnsavedChanges } from './tour-helpers'
import { RequestError } from './tour-ui'
import { suggestTourSlug } from './tour-form-data'

const fields = [
  { name: 'title', label: 'Title', max: 160 }, { name: 'category', label: 'Category', max: 100 },
  { name: 'travelStyle', label: 'Travel style', max: 100 },
] as const
const descriptions = [
  { name: 'shortDescription', label: 'Short description', max: 600 },
  { name: 'detailedDescription', label: 'Full description', max: 12000 },
] as const
const lists = ['highlights', 'inclusions', 'exclusions'] as const
const defaults: TourFields = {
  title: '', category: '', travelStyle: '', shortDescription: '', detailedDescription: '',
  durationDays: 1, durationNights: 0, highlights: [], inclusions: [], exclusions: [],
}

export function TourForm({ tour, saved }: { tour?: TourDetail; saved?: (result: TourDetail) => void }) {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const values = tour ?? defaults
  const base = tour ? '/admin/tours/' + tour.id : '/admin/tours'
  useUnsavedChanges(dirty)

  function change(event: ChangeEvent<HTMLFormElement>) {
    if (!tour && event.target.name === 'title') {
      const slug = event.currentTarget.elements.namedItem('slug')
      if (slug instanceof HTMLInputElement && !slug.dataset.edited) {
        slug.value = suggestTourSlug(event.target.value)
      }
    }
    if (event.target.name === 'slug') event.target.dataset.edited = 'true'
    setDirty(true)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const read = (key: string) => String(form.get(key) ?? '')
    const list = (key: string) => read(key).split(/\r?\n/).map(value => value.trim()).filter(Boolean)
    const fields: TourFields = {
      title: read('title'), category: read('category'), travelStyle: read('travelStyle'),
      shortDescription: read('shortDescription'), detailedDescription: read('detailedDescription'),
      durationDays: Number(read('durationDays')), durationNights: Number(read('durationNights')),
      highlights: list('highlights'), inclusions: list('inclusions'), exclusions: list('exclusions'),
    }
    setBusy(true)
    setError('')
    try {
      const result = await writeTour(tour ? '/' + tour.id : '', tour ? 'PATCH' : 'POST',
        tour ? { ...fields, version: tour.updatedAt } : { ...fields, slug: read('slug'), code: read('code') })
      setDirty(false)
      if (saved) saved(result)
      else navigate('/admin/tours/' + result.id, { replace: true, state: { message: 'Draft tour created.' } })
    } catch (failure) {
      if (failure instanceof AuthApiError && failure.status === 401) refresh()
      else setError(tourMessage(failure))
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={submit} onChange={change} className="space-y-4">
    <fieldset disabled={busy} className={panel + ' grid gap-4 sm:grid-cols-2'}>
      <legend className="px-1 font-semibold">General details</legend>
      {fields.map(field => <label className="field-label" key={field.name}>{field.label} (required)
        <input className={input} name={field.name} defaultValue={values[field.name]} maxLength={field.max} required />
      </label>)}
      {tour ? <p className="break-words text-sm">Code {tour.code} · Slug {tour.slug}</p> : <>
        <label className="field-label">Tour code (required)<input className={input} name="code" maxLength={30} required /></label>
        <label className="field-label">Slug (required)<input className={input} name="slug" maxLength={100} required /></label>
      </>}
      <label className="field-label">Days<input className={input} name="durationDays" type="number" min={1} max={60} defaultValue={values.durationDays} required /></label>
      <label className="field-label">Nights<input className={input} name="durationNights" type="number" min={0} max={59} defaultValue={values.durationNights} required /></label>
      <p className="text-sm text-forest/80 sm:col-span-2">Nights must be one fewer than days. Day tours have zero nights.</p>
      {descriptions.map(field => <label className="field-label sm:col-span-2" key={field.name}>{field.label} (required)
        <textarea className={input} name={field.name} defaultValue={values[field.name]} maxLength={field.max} rows={field.name === 'detailedDescription' ? 6 : 3} required />
      </label>)}
    </fieldset>
    <fieldset disabled={busy} className={panel + ' grid gap-4 lg:grid-cols-3'}>
      <legend className="px-1 font-semibold">Tour content</legend>
      <p className="text-sm text-forest/80 lg:col-span-3">Enter one item per line. Line order is the display order.</p>
      {lists.map(name => <label className="field-label" key={name}><span className="capitalize">{name}</span>
        <textarea className={input} name={name} defaultValue={values[name].join('\n')} rows={5} />
      </label>)}
    </fieldset>
    {error && <RequestError message={error} />}
    <div className="flex flex-wrap gap-2">
      <button className={primary} disabled={busy}>{busy ? 'Saving…' : tour ? 'Save changes' : 'Create draft'}</button>
      <Link className={action} to={base}>Cancel</Link>
    </div>
  </form>
}
