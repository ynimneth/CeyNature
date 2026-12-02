import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { localHttp, trustedOrigins } from './config/env.ts'
import { healthRouter } from './routes/health.routes.ts'
import { publicContentRouter } from './routes/public-content.routes.ts'
import { apiErrorHandler, notFoundHandler } from './middleware/api-error.middleware.ts'
import { createAuthRepository } from './repositories/auth.repository.ts'
import { createAuthRouter } from './routes/auth.routes.ts'

export function createApp(authRepository = createAuthRepository(), origins = trustedOrigins, allowLocalHttp = localHttp) {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({
    origin: (origin, callback) => callback(null, Boolean(origin && origins.has(origin))),
    credentials: true,
    methods: ['GET', 'HEAD', 'POST'],
    allowedHeaders: ['Content-Type', 'X-Auth-Intent', 'X-CSRF-Token'],
  }))
  app.use('/api/v1/auth', (_request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  }, express.json({ limit: '4kb' }), createAuthRouter(authRepository, origins, allowLocalHttp))
  app.use(express.json({ limit: '100kb' }))
  app.use('/api/v1/health', healthRouter)
  app.use('/api/v1', publicContentRouter)
  app.use(notFoundHandler)
  app.use(apiErrorHandler)
  return app
}
