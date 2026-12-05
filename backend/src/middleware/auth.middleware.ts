import type { Request, RequestHandler } from 'express'
import type { AuthRepository, AuthUser } from '../repositories/auth.repository.ts'
import { validCsrf, type AuthSession } from '../services/auth.service.ts'
import { sendError } from '../utils/api-response.ts'

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthSession
  }
}

export const permissions = {
  accessAdmin: ['OWNER', 'ADMIN', 'EDITOR'],
  editDrafts: ['OWNER', 'ADMIN', 'EDITOR'],
  publishContent: ['OWNER', 'ADMIN'],
  manageUsers: ['OWNER'],
  manageBusinessSettings: ['OWNER'],
  viewAuditActivity: ['OWNER'],
  archiveTours: ['OWNER'],
  archiveContent: ['OWNER'],
  archiveMedia: ['OWNER'],
  accessBusiness: ['OWNER', 'ADMIN'],
  manageBusinessLifecycle: ['OWNER'],
} satisfies Record<string, AuthUser['role'][]>

export function hasPermission(permission: keyof typeof permissions, role: AuthUser['role']) {
  const allowed: readonly AuthUser['role'][] = permissions[permission] ?? []
  return allowed.includes(role)
}

export function requireAuthentication(authenticate: (request: Request) => Promise<AuthSession | null>): RequestHandler {
  return async (request, response, next) => {
    const session = await authenticate(request)
    if (!session) {
      sendError(response, 401, 'UNAUTHENTICATED', 'Sign in to continue.')
      return
    }
    request.auth = session
    next()
  }
}

export function requirePermission(permission: keyof typeof permissions, repository: Pick<AuthRepository, 'audit'>): RequestHandler {
  return async (request, response, next) => {
    if (!request.auth) {
      sendError(response, 401, 'UNAUTHENTICATED', 'Sign in to continue.')
      return
    }
    if (!hasPermission(permission, request.auth.user.role)) {
      await repository.audit('ACCESS_DENIED', request.auth.user.id).catch(() => console.error('Authorization audit write failed'))
      sendError(response, 403, 'FORBIDDEN', 'You do not have permission to perform this action.')
      return
    }
    next()
  }
}

export function requireTrustedOrigin(origins: ReadonlySet<string>): RequestHandler {
  return (request, response, next) => {
    const origin = request.get('Origin')
    if (!origin || !origins.has(origin)) {
      sendError(response, 403, 'CSRF_REJECTED', 'Request origin was rejected.')
      return
    }
    next()
  }
}

export const requireSessionCsrf: RequestHandler = (request, response, next) => {
  if (!request.auth || !validCsrf(request.auth.csrf, request.get('X-CSRF-Token'))) {
    sendError(response, 403, 'CSRF_REJECTED', 'Request verification failed.')
    return
  }
  next()
}
