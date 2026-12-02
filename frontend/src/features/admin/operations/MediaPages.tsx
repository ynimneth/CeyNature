import { useCallback,useState,type FormEvent } from 'react'
import { Link,useNavigate,useParams } from 'react-router-dom'
import { imageUrl,page,read,write,type Media } from '../../../services/admin-operations-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { input,panel,primary,tourMessage,useTourRequest,useUnsavedChanges,formatDate } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import { OperationsTitle,PagedResults } from './OperationsUI'

const base='/admin/media'
const back={href:base,label:'Media library'}
const fields=[['altText','Alternative text',250],['caption','Caption',500],['credit','Attribution',200],['rights','Rights',500]] as const

export function MediaListPage(){
 const {state}=useAuth()
 const [search,setSearch]=useState('')
 const [term,setTerm]=useState('')
 const [status,setStatus]=useState('active')
 const [format,setFormat]=useState('')
 const [sort,setSort]=useState('newest')
 const [current,setCurrent]=useState(1)
 const [check,setCheck]=useState('')
 const [error,setError]=useState('')
 const load=useCallback((signal:AbortSignal)=>page<Media>(base,{page:String(current),search:term,status,format,sort},signal),[current,term,status,format,sort])
 const result=useTourRequest(load)
 const owner=state.status==='authenticated'&&state.user.role==='OWNER'
 async function reconcile(){
  try {
   const counts=await read<{missing:number;untracked:number;unsafe:number}>(base+'/reconcile')
   setCheck(`Missing files: ${counts.missing}. Untracked files: ${counts.untracked}. Unsafe entries: ${counts.unsafe}.`)
  }catch(failure){setError(tourMessage(failure))}
 }
 return <div className="space-y-4">
  <OperationsTitle title="Media library"><div className="flex flex-wrap gap-2"><Link className={primary} to={base+'/upload'}>Upload image</Link>
   {owner&&<button className={primary} type="button" onClick={reconcile}>Check storage</button>}</div></OperationsTitle>
  {check&&<p role="status">{check}</p>}{error&&<RequestError message={error}/>}
  <form className={panel+' grid gap-3 sm:grid-cols-2 xl:grid-cols-4'} onSubmit={e=>{e.preventDefault();setTerm(search);setCurrent(1)}}>
   <label className="field-label">Search<input className={input} value={search} maxLength={100} onChange={e=>setSearch(e.target.value)}/></label>
   <label className="field-label">Status<select className={input} value={status} onChange={e=>{setStatus(e.target.value);setCurrent(1)}}>
    <option value="active">Active</option><option value="archived">Archived</option><option value="all">All assets</option></select></label>
   <label className="field-label">Format<select className={input} value={format} onChange={e=>{setFormat(e.target.value);setCurrent(1)}}>
    <option value="">All formats</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select></label>
   <label className="field-label">Sort<select className={input} value={sort} onChange={e=>{setSort(e.target.value);setCurrent(1)}}>
    <option value="newest">Newest</option><option value="name">Filename</option></select></label>
   <div className="flex flex-wrap gap-2 sm:col-span-2"><button className={primary}>Search</button>
    <button className={primary} type="button" onClick={()=>{setSearch('');setTerm('');setStatus('active');setFormat('');setSort('newest');setCurrent(1)}}>Clear filters</button></div>
  </form>
  <PagedResults result={result} current={current} go={setCurrent}>{items=><ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
   {items.map(item=><li key={item.id} className="min-w-0 overflow-hidden rounded border border-forest/20">
    <Link to={base+'/'+item.id} className="block">
     <img crossOrigin="use-credentials" src={imageUrl(item.id,'thumb')} alt={item.altText} className="aspect-video w-full bg-ivory object-contain" loading="lazy"/>
     <div className="space-y-1 break-words p-3 text-sm"><p className="font-semibold underline">{item.originalName}</p>
      <p>{item.width} × {item.height} · {Math.ceil(item.byteSize/1024)} KiB · {item.sourceMimeType.replace('image/','').toUpperCase()}</p>
      <p>{item.archivedAt?'Archived':'Active'} · {Object.values(item._count).reduce((a,b)=>a+b,0)} references</p>
      <p>Uploaded {formatDate(item.createdAt)}</p></div>
    </Link>
   </li>)}
  </ul>}</PagedResults>
 </div>
}

export function MediaRecordPage({mode}:{mode:'upload'|'detail'|'edit'}){
 const {id=''}=useParams()
 if(mode==='upload')return <MediaView key="upload" mode={mode}/>
 return <SavedMedia key={id+mode} id={id} mode={mode}/>
}
function SavedMedia({id,mode}:{id:string;mode:'detail'|'edit'}){
 const load=useCallback((signal:AbortSignal)=>read<Media>(base+'/'+encodeURIComponent(id),signal),[id])
 const result=useTourRequest(load)
 if(result.error)return <RequestError message={result.error} retry={result.retry}/>
 if(!result.data)return <p role="status">Loading media…</p>
 return <MediaView mode={mode} initial={result.data}/>
}
function MediaView({mode,initial}:{mode:'upload'|'detail'|'edit';initial?:Media}){
 const navigate=useNavigate()
 const {state,refresh}=useAuth()
 const [record,setRecord]=useState(initial)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const [busy,setBusy]=useState(false)
 const [dirty,setDirty]=useState(false)
 useUnsavedChanges(dirty)
 const owner=state.status==='authenticated'&&state.user.role==='OWNER'
 const path=base+(record?'/'+record.id:'')
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy)return
  const form=new FormData(e.currentTarget)
  setBusy(true);setError('')
  try{
   const saved=record?await write<Media>(path,'PATCH',{...Object.fromEntries(fields.map(([key])=>[key,form.get(key)])),version:record.updatedAt})
     :await write<Media>(base,'POST',form)
   setDirty(false)
   navigate(base+'/'+saved.id,{replace:true})
  }catch(failure){if(failure instanceof AuthApiError&&failure.status===401)refresh();else setError(tourMessage(failure))}
  finally{setBusy(false)}
 }
 async function lifecycle(){
  if(!record||busy||!window.confirm(record.archivedAt?'Restore this image?':'Archive this image?'))return
  setBusy(true);setError('')
  try{const next=await write<Media>(path+(record.archivedAt?'/restore':'/archive'),'POST',{version:record.updatedAt})
   setRecord(next);setNotice(next.archivedAt?'Image archived.':'Image restored.')}
  catch(failure){if(failure instanceof AuthApiError&&failure.status===401)refresh();else setError(tourMessage(failure))}
  finally{setBusy(false)}
 }
 return <div className="space-y-4">
  <OperationsTitle title={record?.originalName??'Upload image'} back={back}/>
  {notice&&<p role="status">{notice}</p>}{error&&<RequestError message={error}/>}
  {mode==='detail'&&record?<div className={panel+' space-y-4'}>
   <img crossOrigin="use-credentials" src={imageUrl(record.id,'display')} alt={record.altText} className="max-h-[32rem] max-w-full object-contain"/>
   <p>{record.width} × {record.height} · {Math.ceil(record.byteSize/1024)} KiB · {record.sourceMimeType} · {record.archivedAt?'Archived':'Active'}</p>
   <p>Uploaded {formatDate(record.createdAt)} · {Object.values(record._count).reduce((a,b)=>a+b,0)} content references</p>
   <dl className="space-y-2 break-words">{fields.map(([key,label])=><div key={key}><dt className="font-semibold">{label}</dt><dd>{record[key]||'None'}</dd></div>)}</dl>
   <div className="flex flex-wrap gap-2">{!record.archivedAt&&<Link className={primary} to={path+'/edit'}>Edit metadata</Link>}
   {owner&&<button className={primary} disabled={busy} onClick={lifecycle}>{record.archivedAt?'Restore':'Archive'}</button>}</div>
  </div>:record?.archivedAt?<p role="alert">Restore this image before editing its metadata.</p>:
   <form className={panel+' space-y-4'} onSubmit={save} onChange={()=>setDirty(true)}>
    <fieldset className="grid gap-4" disabled={busy}><legend className="sr-only">Image fields</legend>
     {!record&&<label className="field-label">Image<input className={input} name="image" type="file" accept="image/jpeg,image/png,image/webp" required/></label>}
     {fields.map(([key,label,max])=><label className="field-label" key={key}>{label}
      <input className={input} name={key} maxLength={max} required={key==='altText'} defaultValue={record?.[key]??''}/>
     </label>)}
    </fieldset>
    <div className="flex flex-wrap gap-2"><button className={primary} disabled={busy}>{busy?'Saving…':record?'Save metadata':'Upload image'}</button>
    <Link className={primary} to={path}>Cancel</Link></div>
   </form>}
 </div>
}
