import express, { Router, type RequestHandler } from 'express'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { handle } from '../controllers/admin-tour.controller.ts'
import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import { createAdminAccountService } from '../services/admin-account.service.ts'
import { createLoginLimiter } from '../services/login-limiter.ts'
import { verifyPassword } from '../services/password.ts'
import { sendError, sendPaginated, sendSuccess } from '../utils/api-response.ts'

const ownerRole = z.enum(['ADMIN','EDITOR'])
const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
const password = z.string().min(15).max(128)
const create = z.strictObject({name:z.string().trim().min(1).max(120),email,role:ownerRole})
const action = z.enum(['enable','disable','replace','reset','revoke','role'])
const list = z.strictObject({search:z.string().trim().max(100).default(''),page:z.coerce.number().int().min(1).max(10000).default(1),
  limit:z.coerce.number().int().min(1).max(100).default(20),role:z.enum(['OWNER','ADMIN','EDITOR']).optional(),
  status:z.enum(['ACTIVE','DISABLED']).optional(),sort:z.enum(['name','recent']).default('name')})
const activation = z.strictObject({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),password})
const noStore: RequestHandler = (_req,res,next) => {res.set('Cache-Control','private, no-store');res.set('X-Robots-Tag','noindex, nofollow');next()}
const requireJson: RequestHandler = (req, res, next) => {
  if (!req.is('application/json')) {
    sendError(res, 415, 'INVALID_REQUEST_BODY', 'Send an application/json request body.')
    return
  }
  next()
}

export function createAdminAccountRoutes(authenticate: ReturnType<typeof createAuthController>['authenticate'],
  auth: AuthRepository, origins: ReadonlySet<string>, accounts = createAdminAccountService()) {
  const router=Router()
  const admin=Router()
  const key=randomBytes(32)
  const limit=createLoginLimiter()
  const sign=(session:string,expiry:string)=>createHmac('sha256',key).update(session+':'+expiry).digest()
  const reauthenticated: RequestHandler=(req,res,next)=>{
    const [expiry,proof,extra]=req.get('X-Admin-Reauthentication')?.split('.')??[]
    if (!expiry || !proof || extra!==undefined || !/^\d{13}$/.test(expiry) || Number(expiry)<=Date.now() || !/^[A-Za-z0-9_-]{43}$/.test(proof)
      || !timingSafeEqual(sign(req.auth!.id,expiry),Buffer.from(proof,'base64url'))) {
      sendError(res,403,'REAUTH_REQUIRED','Recent owner reauthentication is required.')
      return
    }
    next()
  }
  const rate: RequestHandler=(req,res,next)=>{
    const retry=limit(req.ip)
    if (retry>0) {
      res.set('Retry-After',String(retry))
      sendError(res,429,'TOO_MANY_ATTEMPTS','Too many attempts. Try again later.')
    } else next()
  }
  const origin=requireTrustedOrigin(origins)
  const owner=requirePermission('manageUsers',auth)
  const body=express.json({limit:'8kb'})
  const writes=[origin,requireSessionCsrf,reauthenticated,requireJson,body]
  router.post('/auth/activate',noStore,origin,rate,requireJson,body,handle(async(req,res)=>{
    const parsed=activation.safeParse(req.body)
    if (!parsed.success) return sendError(res,400,'ACTIVATION_FAILED','The activation credential could not be used.')
    return sendSuccess(res,await accounts.redeem(parsed.data.token,parsed.data.password))
  }))
  router.post('/auth/password',noStore,requireAuthentication(authenticate),origin,requireSessionCsrf,rate,requireJson,body,handle(async(req,res)=>{
    const parsed=z.strictObject({current:z.string().min(1).max(128),next:password,confirmation:password})
      .refine(value=>value.next===value.confirmation,{path:['confirmation'],message:'Passwords must match.'}).parse(req.body)
    return sendSuccess(res,await accounts.changePassword(req.auth!.user.id,parsed.current,parsed.next))
  }))
  admin.use(noStore,requireAuthentication(authenticate),owner)
  admin.get('/',handle(async(req,res)=>{
    const {search,page,limit:pageSize,role,status,sort}=list.parse(req.query)
    const {data,total}=await accounts.list(search,page,pageSize,role,status,sort)
    sendPaginated(res,data,page,pageSize,total)
  }))
  admin.post('/reauthenticate',origin,requireSessionCsrf,rate,requireJson,body,handle(async(req,res)=>{
    const parsed=z.strictObject({password:z.string().min(1).max(128)}).parse(req.body)
    const identity=await auth.findUser(req.auth!.user.email)
    if (!identity || identity.id!==req.auth!.user.id || identity.status!=='ACTIVE' || !await verifyPassword(parsed.password,identity.passwordHash)) {
      return sendError(res,403,'REAUTH_FAILED','Reauthentication failed.')
    }
    const expiry=String(Date.now()+5*60_000)
    return sendSuccess(res,{proof:expiry+'.'+sign(req.auth!.id,expiry).toString('base64url')})
  }))
  admin.post('/',...writes,handle(async(req,res)=>sendSuccess(res,await accounts.create(req.auth!.user.id,create.parse(req.body)),201)))
  admin.get('/:id',handle(async(req,res)=>sendSuccess(res,await accounts.detail(z.object({id:z.uuid()}).parse(req.params).id))))
  admin.patch('/:id',...writes,handle(async(req,res)=>{
    const {id}=z.object({id:z.uuid()}).parse(req.params)
    const data=create.omit({role:true}).extend({version:z.iso.datetime({precision:3})}).parse(req.body)
    return sendSuccess(res,await accounts.edit(req.auth!.user.id,id,data))
  }))
  admin.get('/:id/sessions',handle(async(req,res)=>{
    const {id}=z.object({id:z.uuid()}).parse(req.params)
    return sendSuccess(res,await accounts.sessions(id))
  }))
  admin.post('/:id/sessions/:sessionId/revoke',...writes,handle(async(req,res)=>{
    const p=z.object({id:z.uuid(),sessionId:z.uuid()}).parse(req.params)
    return sendSuccess(res,await accounts.revokeSession(req.auth!.user.id,p.id,p.sessionId))
  }))
  admin.post('/:id/:action',...writes,handle(async(req,res)=>{
    const params=z.object({id:z.uuid(),action}).parse(req.params)
    const role=params.action==='role'?z.strictObject({role:ownerRole}).parse(req.body).role:undefined
    if (!role) z.strictObject({}).parse(req.body??{})
    return sendSuccess(res,await accounts.change(req.auth!.user.id,params.id,params.action,role))
  }))
  router.use('/admin/users',admin)
  return router
}
