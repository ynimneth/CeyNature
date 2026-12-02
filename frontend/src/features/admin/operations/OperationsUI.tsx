import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { panel, primary } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import type { Page } from '../../../services/admin-operations-api'

export function OperationsTitle({ title, back, children }: {title:string;back?:{href:string;label:string};children?:ReactNode}) {
 return <header className="mb-5 flex flex-wrap items-end justify-between gap-3"><div className="min-w-0">
  {back&&<nav aria-label="Breadcrumb" className="mb-2 text-sm"><Link className="underline" to={back.href}>{back.label}</Link></nav>}
  <h1 className="break-words font-display text-3xl sm:text-4xl">{title}</h1>
 </div>{children}</header>
}

export function PagedResults<T>({ result, current, go, children }: {
 result:{data?:Page<T>;error?:string;retry:()=>void};current:number;go:(value:number)=>void;children:(items:T[])=>ReactNode
}) {
 if(result.error)return <RequestError message={result.error} retry={result.retry}/>
 if(!result.data)return <p role="status">Loading records…</p>
 return <section className={panel+' space-y-4'} aria-label="Search results">
  <div className="flex flex-wrap items-center justify-between gap-2"><p role="status">{result.data.meta.total} matching records</p>
   <button className={primary} type="button" onClick={result.retry}>Refresh</button>
  </div>
  {result.data.data.length?children(result.data.data):<p>No matching records.</p>}
  <nav className="flex flex-wrap items-center gap-2" aria-label="Result pages">
   <button type="button" className={primary} disabled={current<=1} onClick={()=>go(current-1)}>Previous</button>
   <span className="text-sm">Page {current} of {Math.max(1,result.data.meta.totalPages)}</span>
   <button type="button" className={primary} disabled={current>=result.data.meta.totalPages} onClick={()=>go(current+1)}>Next</button>
  </nav>
 </section>
}
