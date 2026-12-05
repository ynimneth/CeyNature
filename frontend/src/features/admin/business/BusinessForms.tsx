import { useCallback, useDeferredValue, useId, useState, type FormEvent } from 'react'
import { read, write } from '../../../services/admin-operations-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { action, input, panel, primary, tourMessage, useTourRequest } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import { readable, textValue, type Field } from './business-fields'

export type BusinessRow = { id: string; updatedAt?: string } & Record<string, unknown>
export type FormValues = Record<string, unknown>
type Choice = { id: string; label: string }
const businessTime = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
function initialValue(field: Field, value: unknown) {
  if (field.type === 'check') return typeof value === 'boolean' ? value : field.checked ?? false
  if (field.multiple) return Array.isArray(value) ? value : []
  if (field.type === 'list') return Array.isArray(value) ? value.join('\n') : ''
  if (field.type === 'date') return textValue(value).slice(0, 10)
  if (field.type === 'instant' && typeof value === 'string' && value) return businessTime.format(new Date(value)).replace(' ', 'T')
  return textValue(value)
}
function payload(field: Field, value: unknown) {
  if (field.multiple || field.type === 'check') return value
  if (field.type === 'list') return textValue(value).split('\n').map(part => part.trim()).filter(Boolean)
  if (value === '') return null
  if (field.type === 'integer') return Number(value)
  if (field.type === 'instant') return textValue(value) + ':00+05:30'
  return value
}

function RelationControl({ field, value, onChange, scope }: {
  field: Field; value: unknown; onChange: (value: unknown) => void; scope?: string
}) {
  const labelId = useId()
  const [filter, setFilter] = useState('')
  const [chosen, setChosen] = useState<Choice[]>([])
  const search = useDeferredValue(filter)
  const load = useCallback((signal: AbortSignal) => read<Choice[]>('/admin/business/options?' +
    new URLSearchParams({ kind: field.relation!, search, ...(scope ? { scope } : {}) }), signal), [field.relation, scope, search])
  const { data, error } = useTourRequest(load)
  const choices = new Map([...(data ?? []), ...chosen].map(option => [option.id, option]))
  const ids = field.multiple && Array.isArray(value) ? value.map(textValue) : textValue(value) ? [textValue(value)] : []
  for (const id of ids) if (!choices.has(id)) choices.set(id, { id, label: 'Current selection (' + id.slice(0, 8) + ')' })
  return <fieldset className="grid min-w-0 gap-2">
    <legend id={labelId} className="mb-1 text-sm font-semibold">{field.label}{field.required ? ' (required)' : ''}</legend>
    <label className="field-label">Search {field.label.toLowerCase()}
      <input className={input} maxLength={100} value={filter} onChange={e => setFilter(e.target.value)} />
    </label>
    <select className={input} name={field.key} aria-labelledby={labelId} required={field.required && !field.multiple}
      value={field.multiple ? '' : ids[0] ?? ''} onChange={e => {
        const id = e.target.value
        const option = choices.get(id)
        if (option && !chosen.some(item => item.id === id)) setChosen([...chosen, option])
        if (field.multiple) {
          if (id && !ids.includes(id)) onChange([...ids, id])
        } else onChange(id)
      }}>
      <option value="">{field.multiple ? 'Add a selection' : field.required ? 'Choose one' : 'None'}</option>
      {Array.from(choices.values()).filter(option => !field.multiple || !ids.includes(option.id))
        .map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
    {field.multiple && <ul className="flex flex-wrap gap-2">
      {ids.map(id => <li key={id}><button type="button" className={action} onClick={() => onChange(ids.filter(key => key !== id))}>
        Remove {choices.get(id)?.label}
      </button></li>)}
    </ul>}
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
  </fieldset>
}

export function BusinessForm({ fields, initial = {}, submitLabel, onSave, onCancel, scope }: {
  fields: Field[]; initial?: FormValues; submitLabel: string; onSave: (data: FormValues) => Promise<void>; onCancel?: () => void; scope?: string
}) {
  const { refresh } = useAuth()
  const [values, setValues] = useState<FormValues>(() => Object.fromEntries(fields.map(field => [field.key, initialValue(field, initial[field.key])])))
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState('')
  const localId = useId()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setFailure('')
    try { await onSave(Object.fromEntries(fields.map(field => [field.key, payload(field, values[field.key])]))) }
    catch (error) { if (error instanceof AuthApiError && error.status === 401) refresh(); else setFailure(tourMessage(error)) }
    finally { setPending(false) }
  }
  return <form onSubmit={submit} className={panel + ' space-y-4'}>
    <fieldset disabled={pending} className="grid min-w-0 gap-4 sm:grid-cols-2">
      <legend className="sr-only">{submitLabel}</legend>
      {fields.map(field => {
        const value = values[field.key]
        const change = (next: unknown) => setValues(previous => ({
          ...previous, [field.key]: next, ...(field.key === 'customerId' ? { inquiryId: '' } : {}),
        }))
        const controlId = localId + field.key
        if (field.relation) return <RelationControl key={field.key} field={field} value={value} onChange={change}
          scope={field.relation === 'inquiries' ? textValue(values.customerId) || scope : scope} />
        if (field.type === 'check') return <label key={field.key} className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input id={controlId} name={field.key} type="checkbox" checked={Boolean(value)} onChange={e => change(e.target.checked)} />{field.label}
        </label>
        return <label key={field.key} className={'field-label ' + (field.type === 'textarea' ? 'sm:col-span-2' : '')}>
          {field.label}{field.required && ' (required)'}{field.type === 'instant' && ' · Sri Lanka time'}
          {field.choices ? <select id={controlId} name={field.key} className={input} required={field.required} value={textValue(value)} onChange={e => change(e.target.value)}>
            <option value="">{field.required ? 'Choose one' : 'None'}</option>
            {field.choices.map(option => <option key={option} value={option}>{readable(option)}</option>)}
          </select> : field.type === 'textarea' || field.type === 'list' ? <textarea id={controlId} name={field.key}
            className={input} rows={3} maxLength={field.max ?? 1200} required={field.required} value={textValue(value)} onChange={e => change(e.target.value)} />
            : <input id={controlId} name={field.key} className={input} type={field.type === 'instant' ? 'datetime-local' : field.type === 'integer' ? 'number' :
              field.type === 'decimal' ? 'text' : field.type ?? 'text'} min={field.type === 'integer' ? field.min ?? 0 : undefined}
              max={field.type === 'integer' ? field.max ?? 10000 : undefined} inputMode={field.type === 'decimal' ? 'decimal' : undefined}
              maxLength={field.type === 'integer' ? undefined : field.max ?? 100} required={field.required}
              value={textValue(value)} onChange={e => change(e.target.value)} />}
        </label>
      })}
    </fieldset>
    {failure && <RequestError message={failure} />}
    <div className="flex flex-wrap gap-2">
      <button type="submit" disabled={pending} className={primary}>{pending ? 'Saving…' : submitLabel}</button>
      {onCancel && <button type="button" disabled={pending} className={action} onClick={onCancel}>Cancel</button>}
    </div>
  </form>
}

export function BusinessAction({ label, path, version, data = {}, onSuccess }: {
  label: string; path: string; version?: string; data?: FormValues; onSuccess: () => void
}) {
  const { refresh } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit() {
    if (busy || !window.confirm(label + '?')) return
    setBusy(true)
    setError('')
    try { await write(path, 'POST', { ...data, version }); onSuccess() }
    catch (failure) { if (failure instanceof AuthApiError && failure.status === 401) refresh(); else setError(tourMessage(failure)) }
    finally { setBusy(false) }
  }
  return <div><button type="button" disabled={busy} className={action} onClick={submit}>{busy ? 'Saving…' : label}</button>
    {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
  </div>
}
