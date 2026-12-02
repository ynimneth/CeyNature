import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { AuthRepository, AuthUser } from '../repositories/auth.repository.ts'
import { verifyPassword } from './password.ts'

const minute = 60_000
export const sessionLifetime = 12 * 60 * minute
export const idleTimeout = 30 * minute
const activityInterval = minute
const tokenPattern = /^[A-Za-z0-9_-]{43}$/

export const digestToken = (token: string) => createHash('sha256').update(token).digest('hex')
const deriveCsrf = (token: string) => createHmac('sha256', token).update('ceynature:csrf:v1').digest('base64url')
export const validCsrf = (expected: string, supplied?: string) =>
  Boolean(supplied && tokenPattern.test(supplied) && timingSafeEqual(Buffer.from(expected), Buffer.from(supplied)))

export function readSessionToken(header: string | undefined, name: string) {
  const values = header?.split(';').map(part => part.trim()).filter(part => part.startsWith(name + '='))
  if (values?.length !== 1) return
  const token = values[0].slice(name.length + 1)
  if (tokenPattern.test(token)) return token
}

export type AuthSession = { id: string; user: AuthUser; csrf: string }

export function createAuthService(repository: AuthRepository, clock = Date.now) {
  return {
    async login(email: string, password: string, previousToken?: string) {
      const identity = await repository.findUser(email)
      const verified = await verifyPassword(password, identity?.passwordHash)
      if (verified && identity?.status === 'ACTIVE') {
        const token = randomBytes(32).toString('base64url')
        const now = clock()
        const user = await repository.startSession(
          { id: identity.id, passwordHash: identity.passwordHash, role: identity.role }, digestToken(token),
          new Date(now), new Date(now + sessionLifetime), previousToken ? digestToken(previousToken) : undefined,
        )
        if (user) return { token, user }
      }
      try {
        await repository.audit('LOGIN_FAILURE')
      } catch {
        console.error('Authentication failure audit write failed')
      }
      return null
    },
    async authenticate(token?: string): Promise<AuthSession | null> {
      if (!token) return null
      const session = await repository.findSession(digestToken(token))
      const now = clock()
      if (!session || session.revokedAt || session.expiresAt.getTime() <= now || session.user.status !== 'ACTIVE' || session.user.activation) return null
      const activity = (session.lastActivityAt ?? session.createdAt).getTime()
      if (activity <= now - idleTimeout) return null
      if (activity <= now - activityInterval) {
        await repository.touchSession(session.id, new Date(now), new Date(now - activityInterval))
      }
      const { id, name, email, role } = session.user
      return { id: session.id, user: { id, name, email, role }, csrf: deriveCsrf(token) }
    },
    logout: (session: AuthSession) => repository.logout(session.id, session.user.id, new Date(clock())),
  }
}
