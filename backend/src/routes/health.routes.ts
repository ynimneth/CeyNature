import { Router } from 'express'
import { getHealth, getReadiness } from '../controllers/health.controller.ts'

export const healthRouter = Router().get('/', getHealth).get('/ready', getReadiness)
