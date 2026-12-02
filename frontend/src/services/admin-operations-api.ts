import { adminApiBase, AuthApiError, getCsrfToken } from './auth-api'

export type Media = {id:string;originalName:string;sourceMimeType:string;byteSize:number;width:number;height:number;
 altText:string;caption:string|null;credit:string|null;rights:string|null;createdAt:string;updatedAt:string;
 archivedAt:string|null;_count:Record<string,number>}
export type Account = {id:string;name:string;email:string;role:'OWNER'|'ADMIN'|'EDITOR';status:'ACTIVE'|'DISABLED';
 updatedAt:string;createdAt:string;lastLoginAt:string|null;activation:{expiresAt:string}|null}
export type SessionRow = {id:string;createdAt:string;lastActivityAt:string|null;expiresAt:string;revokedAt:string|null;state:string}
export type Audit = {id:string;createdAt:string;label:string;action:string;actorId:string|null;entityType:string;entityId:string|null}
export type Page<T> = {data:T[];meta:{page:number;total:number;totalPages:number}}

async function request<T>(path:string, init:RequestInit) {
 const response=await fetch(adminApiBase+path,{...init,cache:'no-store',credentials:'include'})
 const body=await response.json().catch(()=>null)
 if(!response.ok||body?.success!==true||!Object.hasOwn(body,'data')){
  throw new AuthApiError(response.status,typeof body?.error?.message==='string'&&response.status<500?body.error.message:'The request could not be completed.')
 }
 return body as T
}
export async function read<T>(path:string,signal?:AbortSignal){return (await request<{data:T}>(path,{signal})).data}
export async function page<T>(path:string,params:Record<string,string>,signal:AbortSignal){
 const result=await request<Page<T>>(path+'?'+new URLSearchParams(Object.entries(params).filter(([,v])=>v)),{signal})
 if(!Array.isArray(result.data)||typeof result.meta?.total!=='number')throw new Error('Invalid paginated response.')
 return result
}
export async function write<T>(path:string,method:'PATCH'|'POST',body:object|FormData,proof?:string,csrf=true){
 const headers:Record<string,string>={}
 if(!(body instanceof FormData))headers['Content-Type']='application/json'
 if(csrf)headers['X-CSRF-Token']=(await getCsrfToken()).token
 if(proof)headers['X-Admin-Reauthentication']=proof
 return (await request<{data:T}>(path,{method,headers,body:body instanceof FormData?body:JSON.stringify(body)})).data
}
export const imageUrl=(id:string,variant:'thumb'|'display')=>adminApiBase+'/admin/media/'+encodeURIComponent(id)+'/image?variant='+variant
