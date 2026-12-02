import express,{Router,type RequestHandler} from 'express'
import multer from 'multer'
import { z } from 'zod'
import { env } from '../config/env.ts'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { handle } from '../controllers/admin-tour.controller.ts'
import { requireAuthentication,requirePermission,requireSessionCsrf,requireTrustedOrigin } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import { createMediaService } from '../services/admin-media.service.ts'
import { createLoginLimiter } from '../services/login-limiter.ts'
import { sendError,sendPaginated,sendSuccess } from '../utils/api-response.ts'

const details=z.strictObject({altText:z.string().trim().min(1).max(250),caption:z.string().trim().max(500).nullish(),
 credit:z.string().trim().max(200).nullish(),rights:z.string().trim().max(500).nullish()})
const version=z.iso.datetime({precision:3})
const id=z.object({id:z.uuid()})
export function createAdminMediaRoutes(authenticate:ReturnType<typeof createAuthController>['authenticate'],
 auth:AuthRepository,origins:ReadonlySet<string>,media=createMediaService()){
 const router=Router()
 const origin=requireTrustedOrigin(origins)
 const owner=requirePermission('archiveMedia',auth)
 const json=express.json({limit:'8kb'})
 const write=[origin,requireSessionCsrf]
 const limit=createLoginLimiter()
 let inflight=0
 const parse=multer({storage:multer.memoryStorage(),limits:{fileSize:env.MEDIA_MAX_UPLOAD_BYTES,files:1,fields:4,parts:6,fieldSize:2048}}).single('image')
 const upload:RequestHandler=(req,res,next)=>{
  const retry=limit(req.ip)
  if(retry){res.set('Retry-After',String(retry));sendError(res,429,'TOO_MANY_UPLOADS','Try again later.');return}
  if(inflight>=2){sendError(res,429,'UPLOAD_CAPACITY','Image processing is busy. Try again.');return}
  inflight++
  let processing=false
  let released=false
  const release=()=>{if(!released){released=true;inflight--}}
  res.once('close',()=>{if(!processing)release()})
  parse(req,res,async error=>{
   if(error||!req.file){
    release()
    sendError(res,error instanceof multer.MulterError&&error.code==='LIMIT_FILE_SIZE'?413:400,'INVALID_UPLOAD','Upload one image within the allowed size.')
    return
   }
   if(res.destroyed){release();return}
   processing=true
   try{await handle(async(req,res)=>sendSuccess(res,await media.upload(req.file!.buffer,req.file!.originalname,
    details.parse(req.body),req.auth!.user.id),201))(req,res,next)}
   catch(failure){next(failure)}finally{release()}
  })
 }
 router.use((_req,res,next)=>{res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');next()},
  requireAuthentication(authenticate),requirePermission('accessAdmin',auth))
 router.get('/',handle(async(req,res)=>{
  const q=z.strictObject({search:z.string().trim().max(100).default(''),status:z.enum(['active','archived','all']).default('active'),
    format:z.enum(['image/png','image/jpeg','image/webp']).optional(),sort:z.enum(['newest','name']).default('newest'),
    page:z.coerce.number().int().min(1).max(10000).default(1),limit:z.coerce.number().int().min(1).max(100).default(20)}).parse(req.query)
  const result=await media.list(q.search,q.status,q.format,q.sort,q.page,q.limit)
  sendPaginated(res,result.data,q.page,q.limit,result.total)
 }))
 router.get('/reconcile',owner,handle(async(_req,res)=>sendSuccess(res,await media.reconcile())))
 router.post('/',...write,upload)
 router.patch('/attachments/:kind/:id',...write,json,handle(async(req,res)=>{
  const p=id.extend({kind:z.enum(['tours','destinations','experiences','journal'])}).parse(req.params)
  const data=z.strictObject({mediaId:z.uuid().nullable(),version}).parse(req.body)
  return sendSuccess(res,await media.attachment(p.kind,p.id,data.mediaId,data.version,req.auth!.user.id))
 }))
 router.get('/:id',handle(async(req,res)=>sendSuccess(res,await media.detail(id.parse(req.params).id))))
 router.get('/:id/image',handle(async(req,res)=>{
  const variant=z.strictObject({variant:z.enum(['thumb','display']).default('display')}).parse(req.query).variant
  const bytes=await media.image(id.parse(req.params).id,variant)
  res.set('X-Content-Type-Options','nosniff').type('image/webp').send(bytes)
 }))
 router.patch('/:id',...write,json,handle(async(req,res)=>{
  const {version:at,...metadata}=details.extend({version}).parse(req.body)
  return sendSuccess(res,await media.change(id.parse(req.params).id,at,req.auth!.user.id,'edit',metadata))
 }))
 for(const action of ['archive','restore'] as const)router.post('/:id/'+action,owner,...write,json,handle(async(req,res)=>{
  return sendSuccess(res,await media.change(id.parse(req.params).id,z.strictObject({version}).parse(req.body).version,req.auth!.user.id,action))
 }))
 return router
}
