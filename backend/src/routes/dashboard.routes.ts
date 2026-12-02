import { Router } from 'express'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { dashboardController } from '../controllers/dashboard.controller.ts'
import { requireAuthentication, requirePermission } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import type { DashboardRepository } from '../repositories/dashboard.repository.ts'

export function createDashboardRouter(
  authenticate: ReturnType<typeof createAuthController>['authenticate'],
  authRepository: AuthRepository,
  dashboardRepository: DashboardRepository,
) {
  const router = Router()
  router.get('/dashboard', (_request, response, next) => {
    response.set('Cache-Control', 'private, no-store')
    response.set('X-Robots-Tag', 'noindex, nofollow')
    next()
  }, requireAuthentication(authenticate), requirePermission('accessAdmin', authRepository),
  dashboardController(dashboardRepository))
  return router
}
