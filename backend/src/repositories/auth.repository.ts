import { env } from '../config/env.ts'
import { getPrismaClient } from '../services/prisma.ts'
import type { Prisma, PrismaClient } from '../generated/prisma/client.ts'

const profile = { id: true, name: true, email: true, role: true } as const
export type AuthUser = Prisma.UserGetPayload<{ select: typeof profile }>
type AuditAction = 'OWNER_BOOTSTRAPPED' | 'LOGIN_SUCCESS' | 'LOGIN_FAILURE' | 'LOGOUT' | 'SESSION_REVOKED' | 'ACCESS_DENIED'

async function audit(db: Prisma.TransactionClient, action: AuditAction, actorId?: string, sessionId?: string) {
  await db.auditLog.create({
    data: { action, actorId, entityType: sessionId ? 'Session' : 'Authentication', entityId: sessionId },
  })
}

export function createAuthRepository(client: () => PrismaClient = getPrismaClient) {
  return {
    findUser: (email: string) => client().user.findUnique({ where: { email }, select: { id: true, role: true, status: true, passwordHash: true } }),
    audit: (action: AuditAction, actorId?: string) => audit(client(), action, actorId),
    startSession: async (identity: { id: string; passwordHash: string; role: AuthUser['role'] }, tokenHash: string, now: Date, expiresAt: Date, previousHash?: string) =>
      client().$transaction(async tx => {
        const { count } = await tx.user.updateMany({
          where: { ...identity, status: 'ACTIVE', activation: { is: null } }, data: { lastLoginAt: now },
        })
        if (!count) return null
        const user = await tx.user.findUniqueOrThrow({ where: { id: identity.id }, select: profile })
        if (previousHash) {
          const previous = await tx.session.findUnique({ where: { tokenHash: previousHash }, select: { id: true, userId: true } })
          if (previous?.userId === user.id) await revoke(tx, previous.id, user.id, now)
        }
        const session = await tx.session.create({
          data: { userId: user.id, tokenHash, expiresAt, createdAt: now, lastActivityAt: now },
          select: { id: true },
        })
        await audit(tx, 'LOGIN_SUCCESS', user.id, session.id)
        return user
      }),
    findSession: (tokenHash: string) => client().session.findUnique({
      where: { tokenHash },
      select: {
        id: true, createdAt: true, expiresAt: true, revokedAt: true, lastActivityAt: true,
        user: { select: { ...profile, status: true, activation: { select: { userId: true } } } },
      },
    }),
    touchSession: (id: string, now: Date, before: Date) => client().session.updateMany({
      where: { id, revokedAt: null, OR: [{ lastActivityAt: null }, { lastActivityAt: { lte: before } }] },
      data: { lastActivityAt: now },
    }),
    logout: (id: string, userId: string, now: Date) => client().$transaction(async tx => {
      if (await revoke(tx, id, userId, now)) await audit(tx, 'LOGOUT', userId, id)
    }),
    bootstrap: (data: { name: string; email: string; passwordHash: string }) => client().$transaction(async tx => {
      // READ COMMITTED lets the subsequent lookup see the last lock holder's commit.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(17482561, 1)`
      if (env.proxies.length && (await tx.user.count() || await tx.session.count() || await tx.auditLog.count())) return false
      if (await tx.user.findFirst({ where: { role: 'OWNER' }, select: { id: true } })) return false
      const owner = await tx.user.create({ data: { ...data, role: 'OWNER' }, select: { id: true } })
      await audit(tx, 'OWNER_BOOTSTRAPPED', owner.id)
      return true
    }, { isolationLevel: 'ReadCommitted' }),
    cleanup: (cutoff: Date) => client().session.deleteMany({ where: { expiresAt: { lte: cutoff } } }),
  }
}

async function revoke(tx: Prisma.TransactionClient, id: string, actorId: string, now: Date) {
  const { count } = await tx.session.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: now } })
  if (count) await audit(tx, 'SESSION_REVOKED', actorId, id)
  return count > 0
}

export type AuthRepository = ReturnType<typeof createAuthRepository>
