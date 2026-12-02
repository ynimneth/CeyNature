import { useCallback,useRef,useState,type FormEvent } from 'react'
import { imageUrl,page,write,type Media } from '../../../services/admin-operations-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { input,panel,primary,tourMessage,useTourRequest } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import { PagedResults } from './OperationsUI'

type LinkState={coverMediaId:string|null;updatedAt:string}
type Kind='tours'|'destinations'|'experiences'|'journal'

export function CoverPicker({kind,id,version,current,saved}:{kind:Kind;id:string;version:string;current?:string|null;saved:(next:LinkState)=>void}){
 const {refresh}=useAuth()
 const dialog=useRef<HTMLDialogElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 const [open,setOpen]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function choose(mediaId:string|null){
  if(busy)return
  setBusy(true);setError('')
  try{
   const result=await write<LinkState>('/admin/media/attachments/'+kind+'/'+id,'PATCH',{mediaId,version})
   saved(result);dialog.current?.close()
  }catch(failure){if(failure instanceof AuthApiError &&failure.status===401)refresh();else setError(tourMessage(failure))}
  finally{setBusy(false)}
 }
 return <section className={panel+' space-y-3'} aria-label="Managed cover image">
  <h2 className="font-semibold">Managed cover image</h2>
  {current?<img crossOrigin="use-credentials" src={imageUrl(current,'thumb')} alt="Current managed cover" className="max-h-40 max-w-full object-contain"/>:<p>No managed cover selected.</p>}
  {error&&!open&&<RequestError message={error}/>}
  <div className="flex flex-wrap gap-2">
   <button className={primary} type="button" aria-haspopup="dialog" ref={trigger} disabled={busy} onClick={()=>{setError('');setOpen(true);dialog.current?.showModal()}}>
    {current?'Replace cover':'Choose cover'}
   </button>
   {current&&<button type="button" className={primary} disabled={busy} onClick={()=>{if(window.confirm('Clear the managed cover?'))void choose(null)}}>Clear cover</button>}
  </div>
  <dialog ref={dialog} aria-label="Choose media cover" className="m-auto max-h-[85vh] w-[min(90vw,42rem)] rounded bg-ivory p-4 text-forest backdrop:bg-black/50"
   onClose={()=>{setOpen(false);trigger.current?.focus()}}>
   <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Choose media cover</h3>
    <button className={primary} type="button" onClick={()=>dialog.current?.close()}>Close</button></div>
   {error&&<RequestError message={error}/>}
   {open&&<MediaChoices choose={choose} busy={busy}/>}
  </dialog>
 </section>
}

function MediaChoices({choose,busy}:{choose:(id:string)=>void;busy:boolean}){
 const [term,setTerm]=useState('')
 const [current,setCurrent]=useState(1)
 const load=useCallback((signal:AbortSignal)=>page<Media>('/admin/media',{status:'active',search:term,page:String(current)},signal),[current,term])
 const result=useTourRequest(load)
 function filter(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setTerm(String(new FormData(event.currentTarget).get('search')??''));setCurrent(1)
 }
 return <div className="space-y-3">
  <form onSubmit={filter} className="flex flex-wrap items-end gap-2">
   <label className="field-label">Search media<input className={input} name="search" maxLength={100}/></label>
   <button className={primary}>Search</button>
  </form>
  <PagedResults result={result} current={current} go={setCurrent}>{items=><ul className="grid gap-3 sm:grid-cols-2">
   {items.map(item=><li key={item.id} className="min-w-0 break-words">
    <img crossOrigin="use-credentials" src={imageUrl(item.id,'thumb')} alt={item.altText} className="mb-2 aspect-video max-w-full object-contain"/>
    <button type="button" className={primary} disabled={busy} onClick={()=>choose(item.id)}>Select {item.originalName}</button>
   </li>)}
  </ul>}</PagedResults>
 </div>
}
