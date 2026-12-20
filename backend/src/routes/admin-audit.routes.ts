import { Router } from 'express'
import { z } from 'zod'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { handle } from '../controllers/admin-tour.controller.ts'
import { requireAuthentication,requirePermission } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import { getPrismaClient } from '../services/prisma.ts'
import { activityLabels as administrativeActivityLabels } from '../services/dashboard.service.ts'
import { businessAuditLabels } from '../services/business-shared.ts'
import { TourError } from '../services/admin-tour.service.ts'
import { sendPaginated,sendSuccess } from '../utils/api-response.ts'
import type { Prisma } from '../generated/prisma/client.ts'

const activityLabels = { ...administrativeActivityLabels, ...businessAuditLabels,
  CONTENT_PUBLISHED: 'Editorial content published', CONTENT_WITHDRAWN: 'Editorial content withdrawn' }
const entities=['Authentication','Session','User','Tour','Destination','Experience','BlogPost','MediaAsset','Customer','Inquiry','FollowUpTask','Supplier'] as const
const id=z.uuid()
const query=z.strictObject({
 search:z.string().trim().max(80).default(''),
 action:z.string().trim().max(80).refine(value=>Object.hasOwn(activityLabels,value)).optional(),
 entity:z.enum(entities).optional(),actor:z.uuid().optional(),from:z.iso.datetime().optional(),to:z.iso.datetime().optional(),
 sort:z.enum(['newest','oldest']).default('newest'),page:z.coerce.number().int().min(1).max(10000).default(1),
 limit:z.coerce.number().int().min(1).max(100).default(20),
}).refine(p=>!p.from||!p.to||new Date(p.from)<=new Date(p.to),{path:['to'],message:'Date range is invalid.'})
const projection={id:true,createdAt:true,action:true,actorId:true,entityType:true,entityId:true} as const
type Record = Prisma.AuditLogGetPayload<{select:typeof projection}>
function safe(row:Record){
 const known=Object.hasOwn(activityLabels,row.action)
 return {id:row.id,createdAt:row.createdAt,action:known?row.action:'OTHER',
  label:known?(activityLabels as { [key:string]:string })[row.action]:'Other audit event',
  actorId:id.safeParse(row.actorId).success?row.actorId:null,
  entityType:z.enum(entities).safeParse(row.entityType).success?row.entityType:'Other',
  entityId:id.safeParse(row.entityId).success?row.entityId:null,
 }
}

export function createAdminAuditRoutes(authenticate:ReturnType<typeof createAuthController>['authenticate'],
 auth:AuthRepository,client=getPrismaClient){
 const router=Router()
 router.use((_req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');next()},
  requireAuthentication(authenticate),requirePermission('viewAuditActivity',auth))
 router.get('/options',handle(async(_req,res)=>sendSuccess(res,{actions:Object.entries(activityLabels).map(([id,label])=>({id,label})),entities})))
 router.get('/',handle(async(req,res)=>{
  const q=query.parse(req.query)
  const actions=Object.entries(activityLabels).filter(([action,label])=>(action+' '+label).toLowerCase().includes(q.search.toLowerCase()))
  const where:Prisma.AuditLogWhereInput={
   action:q.action,actorId:q.actor,entityType:q.entity,
   createdAt:{gte:q.from?new Date(q.from):undefined,lte:q.to?new Date(q.to):undefined},
   ...(q.search?{OR:[{action:{in:actions.map(([key])=>key)}},...(id.safeParse(q.search).success?[{entityId:q.search},{actorId:q.search}]:[])]}:{}),
  }
  const db=client()
  const [rows,total]=await db.$transaction([
   db.auditLog.findMany({where,select:projection,skip:(q.page-1)*q.limit,take:q.limit,
    orderBy:[{createdAt:q.sort==='newest'?'desc':'asc'},{id:'asc'}]}), db.auditLog.count({where}),
  ],{isolationLevel:'RepeatableRead'})
  return sendPaginated(res,rows.map(safe),q.page,q.limit,total)
 }))
 router.get('/:id',handle(async(req,res)=>{
  const p=z.object({id}).parse(req.params)
  const row=await client().auditLog.findUnique({where:{id:p.id},select:projection})
  if(!row)throw new TourError(404,'AUDIT_NOT_FOUND','Audit event not found.')
  return sendSuccess(res,safe(row))
 }))
 return router
}
