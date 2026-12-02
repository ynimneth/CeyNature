import { Router } from 'express'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { requireAuthentication, requirePermission, requireTrustedOrigin } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'

export function createAuthRouter(repository: AuthRepository, origins: ReadonlySet<string>, controller: ReturnType<typeof createAuthController>) {
  const router = Router()
  const { authenticate, login, logout, me, csrf } = controller
  const requireSession = requireAuthentication(authenticate)
  const requireAdmin = requirePermission('accessAdmin', repository)
  const trustedOrigin = requireTrustedOrigin(origins)

  router.post('/login', trustedOrigin, login)
  router.post('/logout', trustedOrigin, logout)
  router.get('/me', requireSession, requireAdmin, me)
  router.get('/csrf', requireSession, requireAdmin, csrf)
  return router
}
