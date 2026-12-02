import express, { Router } from 'express'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { createAdminTourController } from '../controllers/admin-tour.controller.ts'
import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import type { AdminTourRepository } from '../repositories/admin-tour.repository.ts'
import { createAdminTourService } from '../services/admin-tour.service.ts'

export function createAdminTourRouter(authenticate: ReturnType<typeof createAuthController>['authenticate'],
  authRepository: AuthRepository, repository: AdminTourRepository, origins: ReadonlySet<string>) {
  const router = Router()
  const controller = createAdminTourController(createAdminTourService(repository))
  const writes = [requireTrustedOrigin(origins), requireSessionCsrf, express.json({ limit: '2mb' })]
  const edit = requirePermission('editDrafts', authRepository)
  const archive = requirePermission('archiveTours', authRepository)
  router.use((_request, response, next) => {
    response.set('Cache-Control', 'private, no-store')
    response.set('X-Robots-Tag', 'noindex, nofollow')
    next()
  }, requireAuthentication(authenticate), requirePermission('accessAdmin', authRepository))
  router.get('/', controller.list)
  router.post('/', ...writes, edit, controller.create)
  router.get('/destination-options', controller.destinations)
  router.get('/:id', controller.detail)
  router.get('/:id/preview', controller.detail)
  router.get('/:id/itinerary', controller.detail)
  router.patch('/:id', ...writes, edit, controller.edit)
  router.put('/:id/itinerary', ...writes, edit, controller.itinerary)
  router.post('/:id/archive', ...writes, archive, controller.archive)
  router.post('/:id/restore', ...writes, archive, controller.restore)
  return router
}
