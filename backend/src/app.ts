import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from './middleware/auth.middleware.ts'
import { handle } from './controllers/admin-tour.controller.ts'
import { decision, changePublication } from './services/publication.ts'
import { sendSuccess } from './utils/api-response.ts'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env, localHttp, trustedOrigins } from './config/env.ts'
import { productionFrontend } from './production-frontend.ts'
import { applyPreviewSecurity } from './middleware/production-security.ts'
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
  const production = env.NODE_ENV === 'production'
  const auth = createAuthController(authRepository, !production && allowLocalHttp)
  app.disable('x-powered-by')
  if (production) {
    origins = new Set([env.FRONTEND_ORIGIN])
    applyPreviewSecurity(app, env.PORT, env.FRONTEND_ORIGIN, env.proxies)
  } else {
    app.use(helmet())
    app.use(cors({
      origin: (origin, callback) => callback(null, Boolean(origin && origins.has(origin))),
      credentials: true,
      methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT'],
      allowedHeaders: ['Content-Type', 'X-Auth-Intent', 'X-CSRF-Token', 'X-Admin-Reauthentication'],
    }))
  }
  if (env.proxies.length) {
    app.post('/api/v1/admin/publication', requireAuthentication(auth.authenticate),
      requirePermission('publishContent', authRepository), requireTrustedOrigin(origins), requireSessionCsrf,
      express.json({ limit: '2kb' }), handle(async (req, res) => {
        sendSuccess(res, await changePublication(decision.parse(req.body), req.auth!.user.id))
      }))
  }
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
  if (env.NODE_ENV === 'production') {
    app.use('/api', notFoundHandler)
    app.use(productionFrontend())
  }
  app.use(notFoundHandler)
  app.use(apiErrorHandler)
  return app
}
