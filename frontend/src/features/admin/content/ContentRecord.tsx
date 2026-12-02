import { useCallback, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { getContent, writeContent, type ContentKind, type ContentRecord as SavedRecord } from '../../../services/admin-content-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { formatDate, input, panel, primary, tourMessage, useTourRequest, useUnsavedChanges } from '../tours/tour-helpers'
import { RequestError, Status } from '../tours/tour-ui'
import { suggestTourSlug } from '../tours/tour-form-data'
import { modules } from './content-fields'
import { CoverPicker } from '../operations/CoverPicker'
import { imageUrl } from '../../../services/admin-operations-api'

function field(record: SavedRecord | undefined, name: string) {
  const value: unknown = record?.[name as keyof SavedRecord]
  return Array.isArray(value) ? value.join('\n') : typeof value === 'string' ? value : ''
}

export function ContentRecord({ kind, mode }: { kind: ContentKind; mode: 'new' | 'detail' | 'edit' | 'preview' }) {
  const { id = '' } = useParams()
  if (mode === 'new') return <ContentView key={kind} kind={kind} mode={mode} />
  return <LoadedRecord key={kind + mode + id} kind={kind} mode={mode} id={id} />
}

function LoadedRecord({ kind, mode, id }: { kind: ContentKind; mode: 'detail' | 'edit' | 'preview'; id: string }) {
  const request = useCallback((signal: AbortSignal) => getContent(kind, id, mode === 'preview', signal), [kind, id, mode])
  const { data, error, retry } = useTourRequest(request)
  if (error) return <RequestError message={error} retry={retry} />
  if (!data) return <p role="status">Loading saved content…</p>
  return <ContentView kind={kind} mode={mode} initial={data} />
}

function ContentView({ kind, mode, initial }: { kind: ContentKind; mode: 'new' | 'detail' | 'edit' | 'preview'; initial?: SavedRecord }) {
  const config = modules[kind]
  const { state, refresh } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [record, setRecord] = useState(initial)
  const [notice, setNotice] = useState(location.state?.saved === true ? 'Draft saved.' : '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const base = '/admin/' + kind
  const path = record ? '/' + record.id : ''
  const draft = record?.publicationStatus === 'DRAFT'
  const owner = state.status === 'authenticated' && state.user.role === 'OWNER'
  const form = mode === 'new' || (mode === 'edit' && draft)
  useUnsavedChanges(dirty)

  async function mutate(endpoint: string, method: 'POST' | 'PATCH', data: object, success: (saved: SavedRecord) => void) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try { success(await writeContent(kind, endpoint, method, data)) }
    catch (failure) {
      if (failure instanceof AuthApiError && failure.status === 401) refresh()
      else setError(tourMessage(failure))
    } finally { setBusy(false) }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const payload = Object.fromEntries(config.fields.map(item => {
      const value = String(data.get(item.name) ?? '')
      return [item.name, item.list ? value.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        : item.optional ? value.trim() || null : value]
    }))
    void mutate(path, record ? 'PATCH' : 'POST',
      record ? { ...payload, version: record.updatedAt } : { ...payload, slug: data.get('slug') }, saved => {
        setDirty(false)
        navigate(base + '/' + saved.id, { replace: true, state: { saved: true } })
      })
  }

  function changeStatus() {
    if (!record) return
    const label = draft ? 'Archive this draft?' : 'Restore this record to draft?'
    if (!window.confirm(label)) return
    void mutate(path + (draft ? '/archive' : '/restore'), 'POST', { version: record.updatedAt }, saved => {
      setRecord(saved)
      setNotice(draft ? 'Draft archived.' : 'Record restored to draft.')
    })
  }

  return <div className="space-y-4">
    <nav aria-label="Breadcrumb" className="text-sm"><Link className="underline" to={base}>{config.heading}</Link> / {mode === 'new' ? 'New draft' : mode === 'edit' ? 'Edit' : mode === 'preview' ? 'Preview' : 'Details'}</nav>
    <header className="flex flex-wrap items-start justify-between gap-3">
      <h1 className="min-w-0 break-words font-display text-3xl sm:text-4xl">{record ? field(record, config.fields[0].name) : 'Create ' + config.singular}</h1>
      {record && <div className="flex flex-wrap gap-2">
        {mode === 'detail' ? <>
          <Link className={primary} to={base + path + '/preview'}>Preview</Link>
          {draft && <Link className={primary} to={base + path + '/edit'}>Edit draft</Link>}
          {owner && record.publicationStatus !== 'PUBLISHED' &&
            <button className={primary} type="button" disabled={busy} onClick={changeStatus}>{draft ? 'Archive' : 'Restore'}</button>}
        </> : <Link className={primary} to={base + path}>Saved details</Link>}
      </div>}
    </header>
    {mode === 'preview' && <p className="rounded bg-amber-50 p-3 text-amber-950">Draft Preview — Internal Use Only</p>}
    {mode === 'edit' && !draft && <p role="alert">Only drafts can be edited.</p>}
    {notice && <p role="status" className="rounded bg-emerald-50 p-3 text-emerald-950">{notice}</p>}
    {error && <RequestError message={error} />}
    {mode==='edit'&&draft&&record&&<CoverPicker kind={kind} id={record.id} current={record.coverMediaId} version={record.updatedAt}
      saved={result=>setRecord({...record,...result})}/>}
    {form ? <form className={panel + ' space-y-4'} onSubmit={save} onChange={event => {
      setDirty(true)
      if (record || !(event.target instanceof HTMLInputElement)) return
      const slug = event.currentTarget.elements.namedItem('slug')
      if (!(slug instanceof HTMLInputElement)) return
      if (event.target === slug) slug.dataset.edited = 'true'
      if (event.target.name === config.fields[0].name && !slug.dataset.edited) slug.value = suggestTourSlug(event.target.value)
    }}>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Draft fields</legend>
        {!record && <label className="field-label">Slug (required)<input name="slug" className={input} maxLength={100} required /></label>}
        {config.fields.map(item => <label className={'field-label ' + (item.multiline ? 'sm:col-span-2' : '')} key={item.name}>
          {item.label}{item.optional ? '' : ' (required)'}
          {item.multiline
            ? <textarea aria-label={item.label + (item.optional ? '' : ' (required)')} className={input} name={item.name} maxLength={item.max} rows={item.name === 'content' ? 12 : 4} required={!item.optional} defaultValue={field(record, item.name)} />
            : <input className={input} name={item.name} maxLength={item.max} required={!item.optional} defaultValue={field(record, item.name)} />}
        </label>)}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={busy}>{busy ? 'Saving…' : record ? 'Save changes' : 'Create draft'}</button>
        <Link className={primary} to={base + path}>Cancel</Link>
      </div>
    </form> : record && <article className={panel + ' space-y-4 break-words'}>
      {record.coverMediaId&&<img crossOrigin="use-credentials" src={imageUrl(record.coverMediaId,'display')} alt="Managed content cover" className="max-h-96 max-w-full object-contain"/>}
      {mode !== 'preview' && <div className="flex flex-wrap items-center gap-2">
        <Status value={record.publicationStatus} /><span className="text-sm">{record.slug} · Updated {formatDate(record.updatedAt)}</span>
        {record.itineraryCount !== undefined && <p className="text-sm">{record.itineraryCount} itinerary links</p>}
      </div>}
      {config.fields.slice(1).filter(item => mode !== 'preview' || !item.name.startsWith('seo')).map(item => {
        const value = field(record, item.name)
        return value ? <section key={item.name}><h2 className="font-semibold">{item.label}</h2>
          <p className="whitespace-pre-wrap leading-relaxed">{value}</p></section> : null
      })}
      {mode !== 'preview' && (field(record, 'imageReferences') || field(record, 'coverImage')) &&
        <p className="whitespace-pre-wrap text-sm">Existing media references: {field(record, 'imageReferences') || field(record, 'coverImage')}</p>}
    </article>}
  </div>
}
