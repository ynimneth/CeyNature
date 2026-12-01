import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.ts'
import { healthRouter } from './routes/health.routes.ts'
import { publicContentRouter } from './routes/public-content.routes.ts'
import { apiErrorHandler, notFoundHandler } from './middleware/api-error.middleware.ts'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(helmet())
  app.use(cors({ origin: env.FRONTEND_ORIGIN }))
  app.use(express.json({ limit: '100kb' }))
  app.use('/api/v1/health', healthRouter)
  app.use('/api/v1', publicContentRouter)
  app.use(notFoundHandler)
  app.use(apiErrorHandler)
  return app
}
