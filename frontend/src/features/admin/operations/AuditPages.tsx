import { useCallback,useState,type FormEvent } from 'react'
import { Link,useParams } from 'react-router-dom'
import { page,read,type Audit } from '../../../services/admin-operations-api'
import { formatDate,input,panel,primary,useTourRequest } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import { OperationsTitle,PagedResults } from './OperationsUI'

const base='/admin/audit-logs'
const loadOptions=(signal:AbortSignal)=>read<{actions:{id:string;label:string}[];entities:string[]}>(base+'/options',signal)

export function AuditListPage(){
 const [filters,setFilters]=useState<Record<string,string>>({})
 const [current,setCurrent]=useState(1)
 const options=useTourRequest(loadOptions)
 const load=useCallback((signal:AbortSignal)=>page<Audit>(base,{...filters,page:String(current)},signal),[filters,current])
 const result=useTourRequest(load)
 function filter(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const data=Object.fromEntries(Array.from(new FormData(e.currentTarget),([key,value])=>[key,String(value)]))
  for(const key of ['from','to'])if(data[key])data[key]=new Date(data[key]).toISOString()
  setCurrent(1);setFilters(data)
 }
 return <div className="space-y-4">
  <OperationsTitle title="Audit logs"/>
  {options.error&&<RequestError message={options.error} retry={options.retry}/>}
  <form className={panel+' grid gap-3 sm:grid-cols-2 xl:grid-cols-4'} onSubmit={filter}>
   <label className="field-label">Search<input className={input} name="search" maxLength={80}/></label>
   <label className="field-label">Action<select name="action" className={input}><option value="">All actions</option>
    {options.data?.actions.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
   <label className="field-label">Entity<select name="entity" className={input}><option value="">All entities</option>
    {options.data?.entities.map(item=><option key={item}>{item}</option>)}</select></label>
   <label className="field-label">Actor ID<input className={input} maxLength={36} name="actor"/></label>
   <label className="field-label">From<input className={input} type="datetime-local" name="from"/></label>
   <label className="field-label">To<input className={input} type="datetime-local" name="to"/></label>
   <label className="field-label">Sort<select className={input} name="sort"><option value="newest">Newest</option><option value="oldest">Oldest</option></select></label>
   <button className={primary}>Apply filters</button>
  </form>
  <PagedResults result={result} current={current} go={setCurrent}>{items=><ul className="divide-y divide-forest/15">
   {items.map(item=><li className="py-3" key={item.id}>
    <Link to={base+'/'+item.id} className="font-semibold underline">{item.label}</Link>
    <p className="text-sm">{formatDate(item.createdAt)} · {item.entityType}</p>
   </li>)}
  </ul>}</PagedResults>
 </div>
}

export function AuditDetailPage(){
 const {id=''}=useParams()
 const load=useCallback((signal:AbortSignal)=>read<Audit>(base+'/'+encodeURIComponent(id),signal),[id])
 const result=useTourRequest(load)
 if(result.error)return <RequestError message={result.error} retry={result.retry}/>
 if(!result.data)return <p role="status">Loading audit event…</p>
 const event=result.data
 return <div className="space-y-4">
  <OperationsTitle title={event.label} back={{href:base,label:'Audit logs'}}/>
  <dl className={panel+' grid gap-3 break-all'}>
   {[['Time',formatDate(event.createdAt)],['Event ID',event.id],['Action',event.action],['Entity',event.entityType],
    ['Entity ID',event.entityId??'Unavailable'],['Actor ID',event.actorId??'Unavailable']].map(([key,value])=>
     <div key={key}><dt className="font-semibold">{key}</dt><dd>{value}</dd></div>)}
  </dl>
 </div>
}
