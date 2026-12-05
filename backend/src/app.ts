import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { localHttp, trustedOrigins } from './config/env.ts'
import { healthRouter } from './routes/health.routes.ts'
import { publicContentRouter } from './routes/public-content.routes.ts'
import { apiErrorHandler, notFoundHandler } from './middleware/api-error.middleware.ts'
import { createAuthRepository } from './repositories/auth.repository.ts'
import { createAuthRouter } from './routes/auth.routes.ts'
import { createAuthController } from './controllers/auth.controller.ts'
import { createDashboardRepository } from './repositories/dashboard.repository.ts'
import { createDashboardRouter } from './routes/dashboard.routes.ts'
import { createAdminTourRouter } from './routes/admin-tour.routes.ts'
import { createAdminTourRepository } from './repositories/admin-tour.repository.ts'
import { createAdminContentRouter } from './routes/admin-content.routes.ts'
import { createContentRepository } from './repositories/admin-content.repository.ts'
import { createAdminAccountRoutes } from './routes/admin-account.routes.ts'
import { createAdminAccountService } from './services/admin-account.service.ts'
import { createAdminMediaRoutes } from './routes/admin-media.routes.ts'
import { createMediaService } from './services/admin-media.service.ts'
import { createAdminAuditRoutes } from './routes/admin-audit.routes.ts'
import { getPrismaClient } from './services/prisma.ts'
import { createBusinessRoutes } from './routes/business.routes.ts'

export function createApp(authRepository = createAuthRepository(), origins = trustedOrigins, allowLocalHttp = localHttp,
  dashboardRepository = createDashboardRepository(), tourRepository = createAdminTourRepository(), contentRepository = createContentRepository,
  accountService = createAdminAccountService(), mediaService = createMediaService(), auditClient = getPrismaClient) {
  const app = express()
  const auth = createAuthController(authRepository, allowLocalHttp)
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin: (origin, callback) => callback(null, Boolean(origin && origins.has(origin))),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT'],
    allowedHeaders: ['Content-Type', 'X-Auth-Intent', 'X-CSRF-Token', 'X-Admin-Reauthentication'],
  }))
  app.use('/api/v1', createAdminAccountRoutes(auth.authenticate, authRepository, origins, accountService))
  app.use('/api/v1/auth', (_request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  }, express.json({ limit: '4kb' }), createAuthRouter(authRepository, origins, auth))
  app.use('/api/v1/admin', createDashboardRouter(auth.authenticate, authRepository, dashboardRepository))
  app.use('/api/v1/admin/tours', createAdminTourRouter(auth.authenticate, authRepository, tourRepository, origins))
  app.use('/api/v1/admin/media', createAdminMediaRoutes(auth.authenticate, authRepository, origins, mediaService))
  app.use('/api/v1/admin/audit-logs', createAdminAuditRoutes(auth.authenticate, authRepository, auditClient))
  app.use('/api/v1/admin', createBusinessRoutes(auth.authenticate, authRepository, origins, auditClient))
  app.use('/api/v1/admin', createAdminContentRouter(auth.authenticate, authRepository, origins, contentRepository))
  app.use(express.json({ limit: '100kb' }))
  app.use('/api/v1/health', healthRouter)
  app.use('/api/v1', publicContentRouter)
  app.use(notFoundHandler)
  app.use(apiErrorHandler)
  return app
}
