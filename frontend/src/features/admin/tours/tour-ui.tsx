import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { TourStatus } from '../../../services/admin-tour-api'
import { action, panel } from './tour-helpers'

export function Status({ value }: { value: TourStatus }) {
  const labels = { DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' }
  const colors = { DRAFT: 'bg-amber-50 text-amber-950', PUBLISHED: 'bg-emerald-100 text-emerald-950', ARCHIVED: 'bg-stone-100 text-stone-800' }
  return <span className={'rounded px-2 py-1 text-xs font-semibold ' + colors[value]}>{labels[value]}</span>
}

export function TourHeading({ title, eyebrow, children }: { title: string; eyebrow?: string; children?: ReactNode }) {
  return <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      {eyebrow && <nav aria-label="Breadcrumb" className="mb-2 text-sm"><Link className="underline" to="/admin/tours">Tours</Link> / {eyebrow}</nav>}
      <h1 className="break-words font-display text-3xl sm:text-4xl">{title}</h1>
    </div>
    {children && <div className="flex flex-wrap gap-2">{children}</div>}
  </header>
}

export function RequestError({ message, retry }: { message: string; retry?: () => void }) {
  return <div className={panel}>
    <p role="alert" className="break-words text-sm font-semibold text-red-800">{message}</p>
    {retry && <button type="button" className={action + ' mt-3'} onClick={retry}>Retry</button>}
  </div>
}
