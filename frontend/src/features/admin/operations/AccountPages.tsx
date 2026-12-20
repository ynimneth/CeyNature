import { useCallback,useState,type FormEvent } from 'react'
import { Link,useNavigate,useParams } from 'react-router-dom'
import { page,read,write,type Account,type SessionRow } from '../../../services/admin-operations-api'
import { AuthApiError } from '../../../services/auth-api'
import { useAuth } from '../../auth/AuthContext'
import { formatDate,input,panel,primary,tourMessage,useTourRequest } from '../tours/tour-helpers'
import { RequestError } from '../tours/tour-ui'
import { OperationsTitle,PagedResults } from './OperationsUI'

const base='/admin/users'
const back={href:base,label:'User management'}
const status=(account:Account)=>account.status==='DISABLED'?'Disabled':account.activation?'Awaiting credential setup':'Active'
type Credential={id:string;token:string;expiresAt:string}
const passwords=(value:FormData,key:string)=>String(value.get(key)??'')

export function AccountListPage(){
 const [filters,setFilters]=useState({search:'',role:'',status:'',sort:'name'})
 const [current,setCurrent]=useState(1)
 const load=useCallback((signal:AbortSignal)=>page<Account>(base,{...filters,page:String(current)},signal),[current,filters])
 const result=useTourRequest(load)
 function filter(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  setCurrent(1)
  setFilters({search:passwords(form,'search'),role:passwords(form,'role'),status:passwords(form,'status'),sort:passwords(form,'sort')})
 }
 return <div className="space-y-4">
  <OperationsTitle title="User management"><Link className={primary} to={base+'/new'}>Create admin account</Link></OperationsTitle>
  <form onSubmit={filter} className={panel+' grid gap-3 sm:grid-cols-2 xl:grid-cols-4'}>
   <label className="field-label">Search<input name="search" className={input} maxLength={100}/></label>
   <label className="field-label">Role<select name="role" className={input}><option value="">All roles</option><option>OWNER</option><option>ADMIN</option><option>EDITOR</option></select></label>
   <label className="field-label">Account status<select name="status" className={input}><option value="">All statuses</option><option value="ACTIVE">Enabled</option><option value="DISABLED">Disabled</option></select></label>
   <label className="field-label">Sort<select name="sort" className={input}><option value="name">Name</option><option value="recent">Most recent</option></select></label>
   <button className={primary}>Apply filters</button>
  </form>
  <PagedResults result={result} current={current} go={setCurrent}>{items=><ul className="divide-y divide-forest/15">
   {items.map(item=><li key={item.id} className="break-words py-3">
    <Link className="font-semibold underline" to={base+'/'+item.id}>{item.name}</Link>
    <p className="text-sm">{item.email} · {item.role} · {status(item)}</p>
    <p className="text-xs">Created {formatDate(item.createdAt)} · Last sign-in {item.lastLoginAt?formatDate(item.lastLoginAt):'Never'}</p>
   </li>)}
  </ul>}</PagedResults>
 </div>
}

export function AccountRecordPage({mode}:{mode:'new'|'detail'|'edit'}){
 const {id=''}=useParams()
 if(mode==='new')return <AccountRecord key="new" mode={mode}/>
 return <LoadedAccount key={id+mode} id={id} mode={mode}/>
}
function LoadedAccount({id,mode}:{id:string;mode:'detail'|'edit'}){
 const request=useCallback((signal:AbortSignal)=>read<Account>(base+'/'+encodeURIComponent(id),signal),[id])
 const result=useTourRequest(request)
 if(result.error)return <RequestError message={result.error} retry={result.retry}/>
 if(!result.data)return <p role="status">Loading account…</p>
 return <AccountRecord key={result.data.id} mode={mode} initial={result.data}/>
}

function AccountRecord({mode,initial}:{mode:'new'|'detail'|'edit';initial?:Account}){
 const {refresh}=useAuth()
 const navigate=useNavigate()
 const [account,setAccount]=useState(initial)
 const [credential,setCredential]=useState<Credential>()
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 const [sessions,setSessions]=useState<SessionRow[]>()
 const [busy,setBusy]=useState(false)
 const [pending,setPending]=useState<{label:string;run:(proof:string)=>Promise<void>}>()
 const path=account?base+'/'+account.id:base
 const editable=account?.role!=='OWNER'
 function fail(failure:unknown){if(failure instanceof AuthApiError&&failure.status===401)refresh();else setError(tourMessage(failure))}
 async function runAction(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(!pending||busy)return
  const form=e.currentTarget
  const password=passwords(new FormData(form),'reauth')
  form.reset()
  setBusy(true);setError('');setMessage('');setCredential(undefined)
  try{
   const {proof}=await write<{proof:string}>(base+'/reauthenticate','POST',{password})
   await pending.run(proof)
   setPending(undefined)
  }catch(failure){fail(failure)}finally{setBusy(false)}
 }
 function queue(label:string,operation:string,body:object={}){
  setPending({label,run:async proof=>{
   const response=await write<Account|Credential>(path+'/'+operation,'POST',body,proof)
   if('token'in response){
    setCredential(response)
    setAccount(await read<Account>(path))
   }else setAccount(response)
   setSessions(undefined);setMessage('Account updated.')
  }})
 }
 function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  const data={name:passwords(form,'name'),email:passwords(form,'email')}
  setPending({label:mode==='new'?'Create disabled account':'Save account details',run:async proof=>{
   if(mode==='new'){
    const created=await write<Credential>(base,'POST',{...data,role:passwords(form,'role')},proof)
    setCredential(created);setAccount(await read<Account>(base+'/'+created.id));setMessage('Disabled account created.')
   }else{
    await write<Account>(path,'PATCH',{...data,version:account?.updatedAt},proof)
    navigate(path,{replace:true})
   }
  }})
 }
 async function loadSessions(){
  try{setSessions(await read<SessionRow[]>(path+'/sessions'))}
  catch(failure){fail(failure)}
 }
 return <div className="space-y-4">
  <OperationsTitle title={account?.name??'Create admin account'} back={back}/>
  {message&&<p role="status">{message}</p>}{error&&<RequestError message={error}/>}
  {credential&&<section className={panel+' break-all'} aria-label="One-time activation credential">
   <p>Share this one-time credential offline. It expires at {formatDate(credential.expiresAt)}. OWNER must enable the account before redemption.</p>
   <p className="my-3 select-all font-mono">{credential.token}</p>
   <button className={primary} onClick={()=>setCredential(undefined)}>Hide credential</button>
  </section>}
  {editable&&(!account||mode==='edit')?<form className={panel+' grid gap-3'} onSubmit={save}>
   <label className="field-label">Full name<input className={input} name="name" required maxLength={120} defaultValue={account?.name}/></label>
   <label className="field-label">Email<input className={input} type="email" name="email" required maxLength={254} defaultValue={account?.email}/></label>
   {!account&&<label className="field-label">Role<select name="role" className={input}><option>EDITOR</option><option>ADMIN</option></select></label>}
   <button className={primary} disabled={busy}>{account?'Save changes':'Create disabled account'}</button>
  </form>:account&&<section className={panel+' space-y-4 break-words'}>
   <p>{account.email} · {account.role} · {status(account)}</p>
   <p>Created {formatDate(account.createdAt)} · Last sign-in {account.lastLoginAt?formatDate(account.lastLoginAt):'Never'}</p>
   {editable&&<div className="flex flex-wrap gap-2">
    <Link className={primary} to={path+'/edit'}>Edit account</Link>
    <button className={primary} onClick={()=>queue(account.status==='DISABLED'?'Enable account':'Disable account',account.status==='DISABLED'?'enable':'disable')}>{account.status==='DISABLED'?'Enable':'Disable'}</button>
    <button className={primary} onClick={()=>queue('Change admin role','role',{role:account.role==='ADMIN'?'EDITOR':'ADMIN'})}>Change role to {account.role==='ADMIN'?'EDITOR':'ADMIN'}</button>
    <button className={primary} onClick={()=>queue(account.activation?'Replace activation credential':'Reset credentials',account.activation?'replace':'reset')}>{account.activation?'Replace activation credential':'Reset credentials'}</button>
    <button className={primary} onClick={()=>queue('Revoke all account sessions','revoke')}>Revoke all sessions</button>
    <button className={primary} onClick={loadSessions}>View sessions</button>
   </div>}
   {sessions&&<ul className="space-y-2">{sessions.length===0&&<li>No sessions.</li>}
    {sessions.map(row=><li key={row.id} className="flex flex-wrap items-center gap-3 border-t border-forest/15 pt-2">
     <span>{row.state} · Created {formatDate(row.createdAt)} · Expires {formatDate(row.expiresAt)} · Last activity {row.lastActivityAt?formatDate(row.lastActivityAt):'Unavailable'}</span>
     {!row.revokedAt&&<button className={primary} onClick={()=>setPending({label:'Revoke this session',run:async proof=>{
      await write(path+'/sessions/'+row.id+'/revoke','POST',{},proof)
      await loadSessions()
      setMessage('Session revoked.')
     }})}>Revoke session</button>}
    </li>)}</ul>}
  </section>}
  {pending&&<form className={panel+' space-y-3'} onSubmit={runAction}>
   <h2 className="font-semibold">{pending.label}</h2>
   <label className="field-label">Confirm with your current password<input className={input} name="reauth" type="password" required autoComplete="current-password" maxLength={128}/></label>
   <div className="flex flex-wrap gap-2"><button className={primary} disabled={busy}>{busy?'Working…':'Confirm action'}</button>
   <button type="button" className={primary} disabled={busy} onClick={()=>setPending(undefined)}>Cancel</button></div>
  </form>}
 </div>
}

export function CredentialsPage({mode}:{mode:'activation'|'password'}){
 const {refresh}=useAuth()
 const [busy,setBusy]=useState(false)
 const [message,setMessage]=useState('')
 const [error,setError]=useState('')
 const activation=mode==='activation'
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy)return
  const form=e.currentTarget
  const data=new FormData(form)
  const next=passwords(data,'next')
  const confirmation=passwords(data,'confirmation')
  if(next!==confirmation){setError('Passwords must match.');return}
  setBusy(true);setError('')
  try{
   await write('/auth/'+(activation?'activate':'password'),'POST',activation?{token:passwords(data,'token'),password:next}
    :{current:passwords(data,'current'),next,confirmation},undefined,!activation)
   form.reset();setMessage('Credentials saved. Sign in with your new password.')
   if(!activation) refresh()
  }catch(failure){if(failure instanceof AuthApiError&&failure.status===401&&!activation)refresh();else setError(tourMessage(failure))}
  finally{setBusy(false)}
 }
 return <div className={activation?'workspace activation mx-auto max-w-lg space-y-4 p-5':'mx-auto max-w-xl space-y-4'}>
  <OperationsTitle title={activation?'Set up your admin account':'Change password'}/>
  {error&&<RequestError message={error}/>}
  {message?<p role="status">{message} <Link to="/admin/login" className="underline">Admin sign-in</Link></p>:
   <form className={panel+' space-y-4'} onSubmit={submit}>
    {activation?<label className="field-label">One-time activation credential<input className={input} name="token" type="password" maxLength={43} required autoComplete="off"/></label>
      :<label className="field-label">Current password<input className={input} name="current" type="password" maxLength={128} required autoComplete="current-password"/></label>}
    <label className="field-label">New password<input className={input} name="next" type="password" minLength={15} maxLength={128} required autoComplete="new-password"/></label>
    <label className="field-label">Confirm new password<input className={input} name="confirmation" type="password" minLength={15} maxLength={128} required autoComplete="new-password"/></label>
    <button className={primary} disabled={busy}>{busy?'Saving…':'Save password'}</button>
   </form>}
 </div>
}
