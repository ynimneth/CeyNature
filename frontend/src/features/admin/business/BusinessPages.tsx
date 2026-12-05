import { useCallback, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { page, read, write } from '../../../services/admin-operations-api'
import { useAuth } from '../../auth/AuthContext'
import { OperationsTitle, PagedResults } from '../operations/OperationsUI'
import { RequestError } from '../tours/tour-ui'
import { action, input, panel, primary, useTourRequest } from '../tours/tour-helpers'
import { assignFields, columns, communicationFields, creationFields, decisionFields, inquiryStates, labels, priorities, readable, sources, supplierCategories, supplierFields, friendly, textValue, type BusinessKind, type Field } from './business-fields'
import { BusinessAction, BusinessForm, type BusinessRow, type FormValues } from './BusinessForms'

const singular: Record<BusinessKind, string> = { customers: 'customer', inquiries: 'inquiry', 'follow-ups': 'follow-up', suppliers: 'supplier' }
const route = (kind: BusinessKind) => '/admin/' + kind
function recordName(kind: BusinessKind, row: BusinessRow) {
  if (kind === 'customers') return textValue(row.firstName) + ' ' + textValue(row.lastName)
  return textValue(row[kind === 'inquiries' ? 'reference' : kind === 'suppliers' ? 'businessName' : 'title'])
}
const statuses: Record<BusinessKind, string[]> = {
  customers: ['ACTIVE', 'INACTIVE', 'ARCHIVED'], inquiries: inquiryStates,
  'follow-ups': ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'], suppliers: ['ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED'],
}
const settings: Partial<Record<BusinessKind, { key: string; label: string; values: string[] }[]>> = {
  inquiries: [{ key: 'source', label: 'Source', values: sources }, { key: 'priority', label: 'Priority', values: priorities }],
  'follow-ups': [{ key: 'queue', label: 'Queue', values: ['today', 'upcoming', 'overdue'] }],
  suppliers: [{ key: 'category', label: 'Category', values: supplierCategories },
    { key: 'verification', label: 'Verification', values: ['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'] },
    { key: 'rateCurrency', label: 'Active rate currency', values: ['LKR', 'USD', 'GBP', 'EUR'] },
    { key: 'observedAvailability', label: 'Recorded availability', values: ['UNKNOWN', 'AVAILABLE', 'LIMITED', 'UNAVAILABLE', 'ON_REQUEST'] }],
}

function ListRow({ kind, row }: { kind: BusinessKind; row: BusinessRow }) {
  const status = textValue(row.crmStatus ?? row.lifecycle ?? row.status)
  return <li className="space-y-1 break-words py-3">
    <Link className="font-semibold underline" to={route(kind) + '/' + row.id}>{recordName(kind, row)}</Link>
    <p className="flex flex-wrap gap-x-3 text-sm">
      {status && <span>{readable(status)}</span>}
      {kind === 'suppliers' && <><span>{readable(textValue(row.category))}</span><span>{readable(textValue(row.planningEligibility))}</span></>}
      {kind === 'inquiries' && <span>{readable(textValue(row.priority))} priority</span>}
      {kind === 'follow-ups' && <span>Due {display(row.dueAt, 'dueAt')}</span>}
    </p>
  </li>
}

export function BusinessList({ kind }: { kind: BusinessKind }) {
  const [initial] = useSearchParams()
  const [current, setPage] = useState(1)
  const [filters, setFilters] = useState<Record<string, string>>((): Record<string, string> => {
    const existing = initial.get('customerId')
    const queue = initial.get('queue')
    if (existing && (kind === 'inquiries' || kind === 'follow-ups')) return { customerId: existing }
    if (queue && kind === 'follow-ups') return { queue }
    return {}
  })
  const base = route(kind)
  const load = useCallback((signal: AbortSignal) => page<BusinessRow>(base, { ...filters, page: String(current) }, signal), [base, current, filters])
  const result = useTourRequest(load)
  const filter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPage(1)
    setFilters(Object.fromEntries(Array.from(new FormData(e.currentTarget), ([key, value]) => [key, String(value)])))
  }
  const fields = [{ key: 'status', label: 'Status', values: statuses[kind] }, ...settings[kind] ?? []]
  return <div className="space-y-4">
    <OperationsTitle title={labels[kind]}><Link className={primary} to={base + '/new' + (filters.customerId ? '?customerId=' + encodeURIComponent(filters.customerId) : '')}>Create {singular[kind]}</Link></OperationsTitle>
    <form onSubmit={filter} className={panel + ' grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4'}>
      {filters.customerId && <input type="hidden" name="customerId" value={filters.customerId} />}
      <label className="field-label">Search<input className={input} name="search" maxLength={100} /></label>
      {fields.map(field => <label key={field.key} className="field-label">{field.label}
        <select className={input} name={field.key} defaultValue={filters[field.key] ?? ''}><option value="">All</option>
          {field.values.map(value => <option key={value} value={value}>{readable(value)}</option>)}
        </select>
      </label>)}
      {kind === 'inquiries' && <>
        <label className="field-label">Received from<input className={input} type="date" name="from" /></label>
        <label className="field-label">Received through<input className={input} type="date" name="to" /></label>
        <AssigneeFilter />
      </>}
      {kind === 'suppliers' && <>
        <label className="field-label">Service<input className={input} name="service" maxLength={100} /></label>
        <label className="field-label">Service language<input className={input} name="language" maxLength={40} /></label>
        <label className="field-label">Rate valid on<input className={input} type="date" name="rateDay" /></label>
      </>}
      {kind === 'follow-ups' && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="mine" value="true" /> Only tasks assigned to me</label>}
      <label className="field-label">Sort<select className={input} name="sort"><option value="newest">Newest</option><option value="oldest">Oldest</option></select></label>
      <button className={primary} type="submit">Apply filters</button>
    </form>
    <PagedResults result={result} current={current} go={setPage}>{items => <ul className="divide-y divide-forest/15">
      {items.map(row => <ListRow key={row.id} kind={kind} row={row} />)}
    </ul>}</PagedResults>
  </div>
}

function AssigneeFilter() {
  const load = useCallback((signal: AbortSignal) => read<{ id: string; label: string }[]>('/admin/business/options?kind=assignees', signal), [])
  const result = useTourRequest(load)
  return <label className="field-label">Assigned to<select className={input} name="assignee"><option value="">Anyone</option>
    {result.data?.map(row => <option key={row.id} value={row.id}>{row.label}</option>)}
  </select></label>
}

const sriLankaTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Colombo' })
const dateOnly = new Set(['arrivalDate', 'departureDate', 'validFrom', 'validUntil', 'startDate', 'endDate', 'expiresOn'])
function display(value: unknown, key: string) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value))) {
    return dateOnly.has(key) ? value.slice(0, 10) : sriLankaTime.format(new Date(value)) + ' SLST'
  }
  return typeof value === 'string' && /^[A-Z_]+$/.test(value) && value.length > 3 ? readable(value) : friendly(value)
}

function Details({ row, fields }: { row: BusinessRow; fields: Field[] }) {
  return <dl className="grid gap-x-5 gap-y-3 break-words sm:grid-cols-2">
    {fields.map(field => <div key={field.key} className="min-w-0"><dt className="text-sm font-semibold">{field.label}</dt>
      <dd className="whitespace-pre-wrap text-sm">{display(row[field.key], field.key)}</dd></div>)}
  </dl>
}
function field(key: string, label: string): Field { return { key, label } }
const labelForState = (row: BusinessRow) => readable(textValue(row.crmStatus ?? row.status ?? row.lifecycle))
const isTerminal = (status: unknown) => status === 'CANCELLED' || status === 'CLOSED_LOST'
function canEdit(kind: BusinessKind, row: BusinessRow) {
  if (kind === 'customers') return row.crmStatus !== 'ARCHIVED'
  if (kind === 'suppliers') return row.lifecycle === 'ACTIVE'
  if (kind === 'follow-ups') return row.status === 'PENDING' || row.status === 'IN_PROGRESS'
  return inquiryStates.includes(textValue(row.status)) && !isTerminal(row.status)
}
function formInitial(kind: BusinessKind, row: BusinessRow): FormValues {
  if (kind !== 'inquiries') return row
  function identifiers(value: unknown, key: string) {
    return Array.isArray(value) ? value.map(item => typeof item === 'object' && item ? (item as FormValues)[key] : '').filter(Boolean) : []
  }
  return { ...row, destinationIds: identifiers(row.destinations, 'destinationId'), experienceIds: identifiers(row.experiences, 'experienceId') }
}

export function BusinessCreate({ kind }: { kind: BusinessKind }) {
  const navigate = useNavigate()
  const [query] = useSearchParams()
  const base = route(kind)
  const initial = {
    crmStatus: 'ACTIVE', priority: 'NORMAL', adults: 1, children: 0,
    customerId: query.get('customerId') ?? '', inquiryId: query.get('inquiryId') ?? '',
  }
  return <div className="space-y-4">
    <OperationsTitle title={'Create ' + singular[kind]} back={{ href: base, label: labels[kind] }} />
    <p className="text-sm">PRELAUNCH writes are limited to the isolated synthetic environment.</p>
    <BusinessForm fields={creationFields[kind]} initial={initial} submitLabel={'Create ' + singular[kind]} onCancel={() => navigate(base)}
      onSave={async data => {
        const saved = await write<BusinessRow>(base, 'POST', data)
        navigate(base + '/' + saved.id, { replace: true, state: { message: saved.duplicateWarning ? 'Record created. A potential duplicate shares this contact information.' : 'Record created.' } })
      }} />
  </div>
}

export function BusinessRecord({ kind }: { kind: BusinessKind }) {
  const { id = '' } = useParams()
  const { state: navigationState } = useLocation()
  const [notice, setNotice] = useState<{ path: string; text: string }>()
  const base = route(kind)
  const path = base + '/' + encodeURIComponent(id)
  const load = useCallback((signal: AbortSignal) => read<BusinessRow>(path, signal), [path])
  const result = useTourRequest(load)
  if (result.error) return <RequestError message={result.error} retry={result.retry} />
  if (!result.data) return <p role="status">Loading record…</p>
  return <RecordView key={kind + ':' + id} kind={kind} row={result.data} path={path}
    message={notice?.path === path ? notice.text : typeof navigationState?.message === 'string' ? navigationState.message : ''}
    retry={(text = 'Record updated.') => { setNotice({ path, text }); result.retry() }} />
}

function RecordView({ kind, row, path, retry, message }: {
  kind: BusinessKind; row: BusinessRow; path: string; retry: (text?: string) => void; message: string
}) {
  const { state } = useAuth()
  const owner = state.status === 'authenticated' && state.user.role === 'OWNER'
  const [edit, setEdit] = useState<'fields' | 'assign' | 'transition'>()
  const after = () => retry()
  const editable = canEdit(kind, row)
  const available = Array.isArray(row.allowedTransitions) ? row.allowedTransitions.map(textValue) : []
  const actionPath = (suffix: string) => path + '/' + suffix
  const submit = (suffix: string, method: 'POST' | 'PATCH') => async (data: FormValues) => {
    const saved = await write<BusinessRow>(path + suffix, method, { ...data, version: row.updatedAt })
    retry(saved.duplicateWarning ? 'Record updated. A potential duplicate shares this contact information.' : undefined)
  }
  return <div className="space-y-4">
    <OperationsTitle title={recordName(kind, row)} back={{ href: route(kind), label: labels[kind] }} />
    {message && <p role="status">{message}</p>}
    <section className={panel + ' space-y-3'} aria-label="Overview">
      <p className="font-semibold">{labelForState(row)}</p>
      {kind === 'suppliers' && <p>{readable(textValue(row.planningEligibility))} · Verification {readable(textValue(row.verificationStatus))}
        {row.lastVerifiedAt ? ' · Reviewed ' + display(row.lastVerifiedAt, 'lastVerifiedAt') : ''}</p>}
      <Details row={row} fields={columns[kind].filter(item => item.type !== 'check' && !item.relation)} />
      {(kind === 'inquiries' || kind === 'follow-ups') && typeof row.customerId === 'string' &&
        <p><Link className="underline" to={'/admin/customers/' + row.customerId}>View customer</Link></p>}
      <div className="flex flex-wrap gap-2">
        {editable && <button type="button" className={primary} onClick={() => setEdit('fields')}>Edit {singular[kind]}</button>}
        {kind === 'customers' && owner && <BusinessAction label={row.crmStatus === 'ARCHIVED' ? 'Restore customer' : 'Archive customer'}
          path={actionPath(row.crmStatus === 'ARCHIVED' ? 'restore' : 'archive')} version={row.updatedAt} onSuccess={after} />}
        {kind === 'suppliers' && owner && <>
          {row.lifecycle !== 'ACTIVE' && <BusinessAction label="Restore supplier" path={actionPath('restore')} version={row.updatedAt} onSuccess={after} />}
          {row.lifecycle !== 'ARCHIVED' && <BusinessAction label="Archive supplier" path={actionPath('archive')} version={row.updatedAt} onSuccess={after} />}
          {row.lifecycle === 'ACTIVE' && <><BusinessAction label="Suspend supplier" path={actionPath('suspend')} version={row.updatedAt} onSuccess={after} />
            <BusinessAction label="Mark supplier inactive" path={actionPath('deactivate')} version={row.updatedAt} onSuccess={after} /></>}
        </>}
        {kind === 'inquiries' && editable && <button type="button" className={action} onClick={() => setEdit('assign')}>Assign inquiry</button>}
        {kind === 'inquiries' && available.length > 0 && <button type="button" className={action} onClick={() => setEdit('transition')}>Change status</button>}
        {kind === 'follow-ups' && editable && <>
          {row.status === 'PENDING' && <BusinessAction label="Start follow-up" path={actionPath('status')} version={row.updatedAt}
            data={{ status: 'IN_PROGRESS' }} onSuccess={after} />}
          <BusinessAction label="Complete follow-up" path={actionPath('complete')} version={row.updatedAt} onSuccess={after} />
          <BusinessAction label="Cancel follow-up" path={actionPath('cancel')} version={row.updatedAt} onSuccess={after} />
        </>}
      </div>
    </section>
    {edit === 'fields' && <BusinessForm fields={columns[kind]} initial={formInitial(kind, row)} submitLabel="Save changes"
      onCancel={() => setEdit(undefined)} onSave={submit('', 'PATCH')} />}
    {edit === 'assign' && <BusinessForm fields={assignFields} initial={row} submitLabel="Save assignment"
      onCancel={() => setEdit(undefined)} onSave={submit('/assign', 'POST')} />}
    {edit === 'transition' && <BusinessForm fields={[{ key: 'status', label: 'Next status', choices: available, required: true },
      { key: 'reason', label: 'Reason', type: 'textarea', max: 300 }]} submitLabel="Save transition"
      onCancel={() => setEdit(undefined)} onSave={submit('/status', 'POST')} />}
    {kind === 'customers' && <CustomerHistory row={row} path={path} />}
    {kind === 'inquiries' && <History path={path + '/history'} title="Status history" render={entry =>
      <Details row={entry} fields={[field('fromStatus', 'From'), field('toStatus', 'To'), field('actor', 'Recorded by'), field('reason', 'Reason'), field('createdAt', 'When')]} />} />}
    {kind === 'inquiries' && typeof row.customerId === 'string' && <InquiryRelations row={row} customerId={row.customerId} editable={editable} />}
    {kind === 'suppliers' && <SupplierWorkspace row={row} path={path} owner={owner} refreshParent={after} />}
  </div>
}

function History({ path, title, filters, render, top }: {
  path: string; title: string; filters?: Record<string, string>; render: (row: BusinessRow, refresh: () => void) => ReactNode; top?: ReactNode
}) {
  const [current, setPage] = useState(1)
  const filterKey = new URLSearchParams(filters).toString()
  const load = useCallback((signal: AbortSignal) => page<BusinessRow>(path, {
    ...Object.fromEntries(new URLSearchParams(filterKey)), page: String(current), limit: '10',
  }, signal), [path, current, filterKey])
  const result = useTourRequest(load)
  return <section className="space-y-3" aria-label={title}>
    <h2 className="text-lg font-semibold">{title}</h2>{top}
    <PagedResults result={result} current={current} go={setPage}>{items => <ul className="divide-y divide-forest/15">
      {items.map(row => <li key={row.id} className="space-y-2 py-3">{render(row, result.retry)}</li>)}
    </ul>}</PagedResults>
  </section>
}

function InquiryRelations({ row, customerId, editable }: { row: BusinessRow; customerId: string; editable: boolean }) {
  const [section, setSection] = useState('communications')
  return <section aria-label="Inquiry workspace" className="space-y-3">
    <label className="field-label">Related records<select className={input} value={section} onChange={event => setSection(event.target.value)}>
      <option value="communications">Communications</option><option value="follow-ups">Follow-ups</option>
    </select></label>
    {section === 'communications' ? <History key={section} path={'/admin/customers/' + customerId + '/communications'} title="Inquiry communications"
      filters={{ inquiryId: row.id }} render={entry => <Details row={entry} fields={[
        field('subject', 'Subject'), field('summary', 'Summary'), field('recordedBy', 'Recorded by'), field('occurredAt', 'When'),
      ]} />} /> : <History key={section} path="/admin/follow-ups" title="Inquiry follow-ups" filters={{ inquiryId: row.id }}
      top={editable && <Link className={primary} to={'/admin/follow-ups/new?customerId=' + customerId + '&inquiryId=' + row.id}>Create follow-up</Link>}
      render={entry => <Link className="font-semibold underline" to={'/admin/follow-ups/' + entry.id}>{textValue(entry.title)}</Link>} />}
  </section>
}

function CustomerHistory({ row, path }: { row: BusinessRow; path: string }) {
  const [selected, setSelected] = useState('inquiries')
  const [composing, setComposing] = useState<FormValues>()
  const [revision, setRevision] = useState(0)
  const active = row.crmStatus === 'ACTIVE'
  return <section className="space-y-4" aria-label="Customer history">
    <label className="field-label">Customer workspace<select className={input} value={selected} onChange={e => { setSelected(e.target.value); setComposing(undefined) }}>
      <option value="inquiries">Inquiries</option><option value="communications">Communications</option><option value="follow-ups">Follow-ups</option>
    </select></label>
    {selected === 'communications' ? <History key={'communications:' + revision} path={path + '/communications'} title="Communication history"
      top={<>
        {active && !composing && <button type="button" className={primary} onClick={() => setComposing({})}>Record communication</button>}
        {composing && <BusinessForm fields={communicationFields} initial={composing} scope={row.id} submitLabel="Save communication"
          onCancel={() => setComposing(undefined)} onSave={async data => {
            await write(path + '/communications', 'POST', data)
            setComposing(undefined)
            setRevision(i => i + 1)
          }} />}
      </>} render={entry => <>
        <Details row={entry} fields={[field('subject', 'Subject'), field('occurredAt', 'When'), field('channel', 'Channel'),
          field('direction', 'Direction'), field('recordedBy', 'Recorded by'), field('summary', 'Summary'), field('correctionOfId', 'Correction of')]} />
        {active && <button type="button" className={action} onClick={() => setComposing({ ...entry, correctionOfId: entry.id })}>Record correction</button>}
      </>} /> : <History key={selected} path={route(selected === 'inquiries' ? 'inquiries' : 'follow-ups')} title={selected === 'inquiries' ? 'Related inquiries' : 'Related follow-ups'}
      filters={{ customerId: row.id }} top={active && <Link className={primary} to={'/admin/' + selected + '/new?customerId=' + row.id}>
        Create {selected === 'inquiries' ? 'inquiry' : 'follow-up'}
      </Link>} render={entry => <Link className="font-semibold underline" to={'/admin/' + selected + '/' + entry.id}>
        {recordName(selected === 'inquiries' ? 'inquiries' : 'follow-ups', entry)} · {labelForState(entry)}
      </Link>} />}
  </section>
}

type SupplierSection = keyof typeof supplierFields
const supplierSections = Object.keys(supplierFields) as SupplierSection[]
function SupplierWorkspace({ row, path, owner, refreshParent }: { row: BusinessRow; path: string; owner: boolean; refreshParent: () => void }) {
  const [section, setSection] = useState<SupplierSection>('contacts')
  const [editor, setEditor] = useState<BusinessRow | 'new' | 'decision'>()
  const [revision, setRevision] = useState(0)
  const active = row.lifecycle === 'ACTIVE'
  const endpoint = path + '/' + section
  const fields: Field[] = supplierFields[section]
  const editSupported = section === 'contacts' || section === 'services' || section === 'rates'
  const caption = section === 'availability' ? 'Record availability observation' :
    section === 'verifications' ? 'Record verification evidence' : section === 'evaluations' ? 'Record evaluation' : 'Add ' + section.slice(0, -1)
  return <section className="space-y-4" aria-label="Supplier workspace">
    <label className="field-label">Supplier workspace<select className={input} value={section}
      onChange={e => { setSection(e.target.value as SupplierSection); setEditor(undefined) }}>
      {supplierSections.map(value => <option key={value} value={value}>{readable(value)}</option>)}
    </select></label>
    {section === 'availability' && <p className="text-sm">Manually recorded observations. Check the last checked time before using them for planning.</p>}
    {active && <div className="flex flex-wrap gap-2">
      <button type="button" className={primary} onClick={() => setEditor('new')}>{caption}</button>
      {owner && section === 'verifications' && <button type="button" className={primary} onClick={() => setEditor('decision')}>Record verification decision</button>}
    </div>}
    {editor && <BusinessForm key={typeof editor === 'string' ? editor : editor.id} fields={editor === 'decision' ? decisionFields : fields}
      initial={typeof editor === 'object' ? editor : {}} scope={row.id} submitLabel={editor === 'decision' ? 'Save decision' : 'Save record'}
      onCancel={() => setEditor(undefined)} onSave={async data => {
        const target = typeof editor === 'object' ? endpoint + '/' + editor.id : editor === 'decision' ? endpoint + '/decision' : endpoint
        const body = { ...data, ...(typeof editor === 'object' ? { version: editor.updatedAt } : section === 'verifications' ? { version: row.updatedAt } : {}) }
        await write(target, typeof editor === 'object' ? 'PATCH' : 'POST', body)
        setEditor(undefined)
        setRevision(count => count + 1)
        if (section === 'verifications') refreshParent()
      }} />}
    <History key={section + ':' + revision} path={endpoint} title={readable(section)} render={(item, refresh) => <>
      <Details row={item} fields={[...fields.filter(f => !f.relation),
        ...(section === 'rates' ? [field('lifecycle', 'Lifecycle'), field('validity', 'Date validity'), field('confirmedAt', 'Last confirmed')] : []),
        ...(section === 'verifications' ? [field('decision', 'Decision'), field('reviewedAt', 'Reviewed'), field('reviewer', 'Reviewer')] : []),
        ...(section === 'evaluations' ? [field('weightedScore', 'Weighted score out of 100'), field('evaluatedAt', 'Evaluated at')] : [])]} />
      <div className="flex flex-wrap gap-2">
        {active && editSupported && (section !== 'rates' || ['DRAFT', 'ACTIVE'].includes(textValue(item.lifecycle))) &&
          <button type="button" className={action} onClick={() => setEditor(item)}>{section === 'rates' && item.lifecycle === 'ACTIVE' ? 'Create revision' : 'Edit record'}</button>}
        {active && section === 'rates' && item.lifecycle === 'DRAFT' && <BusinessAction label="Confirm and activate rate"
          path={endpoint + '/' + item.id + '/activate'} version={item.updatedAt} onSuccess={refresh} />}
        {active && section === 'rates' && ['DRAFT', 'ACTIVE'].includes(textValue(item.lifecycle)) && <BusinessAction label="Archive rate"
          path={endpoint + '/' + item.id + '/archive'} version={item.updatedAt} onSuccess={refresh} />}
      </div>
    </>} />
  </section>
}
