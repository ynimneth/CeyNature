import express, { Router } from 'express'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { createContentController } from '../controllers/admin-content.controller.ts'
import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import type { createContentRepository } from '../repositories/admin-content.repository.ts'
import { createContentService } from '../services/admin-content.service.ts'
import { contentKinds } from '../validators/admin-content.validators.ts'

export function createAdminContentRouter(authenticate: ReturnType<typeof createAuthController>['authenticate'],
  auth: AuthRepository, origins: ReadonlySet<string>, repository: typeof createContentRepository) {
  const router = Router()
  for (const kind of contentKinds) {
    const content = Router()
    const controller = createContentController(kind, createContentService(kind, repository(kind)))
    const write = [requireTrustedOrigin(origins), requireSessionCsrf, express.json({ limit: '256kb' })]
    const edit = requirePermission('editDrafts', auth)
    const lifecycle = requirePermission('archiveContent', auth)
    content.use((_request, response, next) => {
      response.set('Cache-Control', 'private, no-store')
      response.set('X-Robots-Tag', 'noindex, nofollow')
      next()
    }, requireAuthentication(authenticate), requirePermission('accessAdmin', auth))
    content.get('/', controller.list)
    content.get('/:id', controller.detail)
    content.get('/:id/preview', controller.detail)
    content.post('/', edit, ...write, controller.create)
    content.patch('/:id', edit, ...write, controller.edit)
    content.post('/:id/archive', lifecycle, ...write, controller.archive)
    content.post('/:id/restore', lifecycle, ...write, controller.restore)
    router.use('/' + kind, content)
  }
  return router
}
