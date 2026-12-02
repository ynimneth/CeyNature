import { randomBytes } from 'node:crypto'
import type { Prisma } from '../generated/prisma/client.ts'
import type { UserRole } from '../generated/prisma/enums.ts'
import { getPrismaClient } from './prisma.ts'
import { digestToken } from './auth.service.ts'
import { hashPassword, verifyPassword } from './password.ts'
import { TourError } from './admin-tour.service.ts'

const lifetime = 15 * 60_000
const safeUser = { id:true, name:true, email:true, role:true, status:true, updatedAt:true, createdAt:true, lastLoginAt:true,
  activation:{select:{expiresAt:true}} } as const
const deny = () => new TourError(400, 'ACTIVATION_FAILED', 'The activation credential could not be used.')
const missing = () => new TourError(404, 'ACCOUNT_NOT_FOUND', 'Eligible account not found.')
const event = async (tx: Prisma.TransactionClient, action: string, entityId: string, actorId?: string) =>
  tx.auditLog.create({data:{ action, entityType:'User', entityId, actorId }})
const randomToken = () => randomBytes(32).toString('base64url')

async function lock(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`
  const user = await tx.user.findUnique({where:{id},select:safeUser})
  if (!user || user.role === 'OWNER') throw missing()
  return user
}

function revoke(tx: Prisma.TransactionClient, id: string) {
  return tx.session.updateMany({where:{userId:id,revokedAt:null},data:{revokedAt:new Date()}})
}

async function issue(tx: Prisma.TransactionClient, userId: string) {
  const token = randomToken()
  const now = new Date()
  const credential = {tokenHash:digestToken(token),createdAt:now,expiresAt:new Date(now.getTime()+lifetime)}
  await tx.userActivation.upsert({where:{userId},create:{userId,...credential},update:credential})
  return { token, expiresAt:credential.expiresAt }
}

export function createAdminAccountService(client = getPrismaClient, writeAudit = event) {
  return {
    async list(term: string, page: number, limit: number, role?: UserRole, status?: 'ACTIVE'|'DISABLED', sort: 'name'|'recent' = 'name') {
      const where: Prisma.UserWhereInput = {role,status,OR:term?[{name:{contains:term,mode:'insensitive'}},{email:{contains:term,mode:'insensitive'}}]:undefined}
      const db=client()
      const [data,total]=await db.$transaction([
        db.user.findMany({where,select:safeUser,orderBy:[sort==='recent'?{createdAt:'desc'}:{name:'asc'},{id:'asc'}],skip:(page-1)*limit,take:limit}),
        db.user.count({where}),
      ],{isolationLevel:'RepeatableRead'})
      return {data,total}
    },
    async detail(id:string) {
      const user=await client().user.findUnique({where:{id},select:safeUser})
      if(!user)throw missing()
      return user
    },
    async create(actor: string, data: {name:string;email:string;role:'ADMIN'|'EDITOR'}) {
      const passwordHash = await hashPassword(randomToken())
      return client().$transaction(async tx => {
        const {count}=await tx.user.createMany({data:{...data,passwordHash,status:'DISABLED'},skipDuplicates:true})
        if (!count) throw new TourError(409,'ACCOUNT_EMAIL_CONFLICT','That email is already in use.')
        const user = await tx.user.findUniqueOrThrow({where:{email:data.email},select:{id:true}})
        const activation = await issue(tx,user.id)
        await event(tx,'ADMIN_ACCOUNT_CREATED',user.id,actor)
        return {id:user.id,...activation}
      })
    },
    change(actor: string, id: string, operation: 'enable'|'disable'|'replace'|'reset'|'revoke'|'role', role?: Exclude<UserRole,'OWNER'>) {
      return client().$transaction(async tx => {
        const user=await lock(tx,id)
        if (operation==='enable' || operation==='disable') {
          await tx.user.update({where:{id},data:{status:operation==='enable'?'ACTIVE':'DISABLED'}})
          if (operation==='disable') {
            if (user.activation) {
              // Keep the pending marker, but retire the credential with an unknown digest and elapsed expiry.
              const now=Date.now()
              await tx.userActivation.update({where:{userId:id},data:{
                tokenHash:digestToken(randomToken()),createdAt:new Date(now-1000),expiresAt:new Date(now-1),
              }})
            }
            await revoke(tx,id)
          }
          await event(tx,operation==='enable'?'ADMIN_ACCOUNT_ENABLED':'ADMIN_ACCOUNT_DISABLED',id,actor)
        } else if (operation==='replace' || operation==='reset') {
          if (operation==='replace' && !user.activation) {
            throw new TourError(409,'ACCOUNT_ALREADY_SETUP','This account has already completed credential setup.')
          }
          if (operation==='reset') await tx.user.update({where:{id},data:{status:'DISABLED'}})
          const activation=await issue(tx,id)
          await revoke(tx,id)
          await event(tx,operation==='reset'?'ADMIN_CREDENTIAL_RESET':'ADMIN_ACTIVATION_REPLACED',id,actor)
          return {id,...activation}
        } else if (operation==='role' && role) {
          await tx.user.update({where:{id},data:{role}})
          await revoke(tx,id)
          await event(tx,'ADMIN_ROLE_UPDATED',id,actor)
        } else {
          await revoke(tx,id)
          await event(tx,'ADMIN_SESSIONS_REVOKED',id,actor)
        }
        return tx.user.findUniqueOrThrow({where:{id},select:safeUser})
      })
    },
    async sessions(id: string) {
      const db=client()
      const user=await db.user.findUnique({where:{id},select:{role:true}})
      if(!user||user.role==='OWNER')throw missing()
      const rows=await db.session.findMany({where:{userId:id},take:50,orderBy:[{createdAt:'desc'},{id:'desc'}],
        select:{id:true,createdAt:true,lastActivityAt:true,expiresAt:true,revokedAt:true}})
      const now=Date.now()
      return rows.map(row=>({...row,state:row.revokedAt?'Revoked':row.expiresAt.getTime()<=now?'Expired'
        :now-(row.lastActivityAt??row.createdAt).getTime()>=30*60_000?'Idle expired':'Active'}))
    },
    revokeSession(actor: string, id: string, sessionId: string) {
      return client().$transaction(async tx=>{
        await lock(tx,id)
        const {count}=await tx.session.updateMany({where:{id:sessionId,userId:id,revokedAt:null},data:{revokedAt:new Date()}})
        if(!count) throw missing()
        await event(tx,'ADMIN_SESSIONS_REVOKED',id,actor)
        return {revoked:true}
      })
    },
    edit(actor:string,id:string,data:{name:string;email:string;version:string}) {
      return client().$transaction(async tx=>{
        const user=await lock(tx,id)
        if(user.updatedAt.toISOString()!==data.version)throw new TourError(409,'ACCOUNT_CONFLICT','This account changed. Refresh and try again.')
        const result=await tx.user.update({where:{id},data:{name:data.name,email:data.email,
          updatedAt:new Date(Math.max(Date.now(),user.updatedAt.getTime()+1))},select:safeUser})
        await event(tx,'ADMIN_ACCOUNT_UPDATED',id,actor)
        return result
      }).catch((error:unknown)=>{
        if(error instanceof Error && 'code' in error && error.code==='P2002') {
          throw new TourError(409,'ACCOUNT_EMAIL_CONFLICT','That email is already in use.')
        }
        throw error
      })
    },
    async changePassword(id:string,current:string,next:string){
      const db=client()
      const old=await db.user.findUnique({where:{id},select:{passwordHash:true}})
      if(!old||!await verifyPassword(current,old.passwordHash))throw new TourError(403,'PASSWORD_REJECTED','Current password could not be verified.')
      const passwordHash=await hashPassword(next)
      return db.$transaction(async tx=>{
        const {count}=await tx.user.updateMany({where:{id,passwordHash:old.passwordHash,status:'ACTIVE',activation:{is:null}},data:{passwordHash}})
        if(!count)throw new TourError(409,'PASSWORD_CONFLICT','Account credentials changed. Sign in again.')
        await revoke(tx,id)
        await event(tx,'ADMIN_PASSWORD_CHANGED',id,id)
        return {changed:true}
      })
    },
    async redeem(token: string, password: string) {
      const tokenHash=digestToken(token)
      const db=client()
      const candidate=await db.userActivation.findUnique({where:{tokenHash},select:{userId:true}})
      if (!candidate) throw deny()
      const passwordHash=await hashPassword(password)
      return db.$transaction(async tx => {
        const {userId}=candidate
        await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
        const user=await tx.user.findUnique({where:{id:userId},select:{role:true,status:true}})
        if (!user || user.role==='OWNER' || user.status!=='ACTIVE') throw deny()
        const redeemed=await tx.$queryRaw<{userId:string}[]>`
          DELETE FROM "UserActivation" WHERE "userId" = ${userId} AND "tokenHash" = ${tokenHash}
          AND "expiresAt" > (clock_timestamp() AT TIME ZONE 'UTC') RETURNING "userId"
        `
        if (redeemed.length!==1) throw deny()
        await tx.user.update({where:{id:userId},data:{passwordHash}})
        await revoke(tx,userId)
        await writeAudit(tx,'ADMIN_ACTIVATION_REDEEMED',userId,userId)
        return {activated:true}
      })
    },
  }
}
