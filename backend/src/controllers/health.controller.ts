import type { Request, Response } from 'express'
import { getPrismaClient } from '../services/prisma.ts'

export function getHealth(_request: Request, response: Response) {
  response.status(200).json({
    status: 'ok',
    service: 'ceynature-tours-api',
    prelaunch: true,
    timestamp: new Date().toISOString(),
  })
}

export async function getReadiness(_request: Request, response: Response) {
  try {
    const query = getPrismaClient().$queryRaw`SELECT 1`
    await Promise.race([
      query,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Database readiness timeout')), 3000)),
    ])
    response.status(200).json({ status: 'ok', database: 'connected', prelaunch: true })
  } catch {
    response.status(503).json({ status: 'unavailable', database: 'unavailable', prelaunch: true })
  }
}
