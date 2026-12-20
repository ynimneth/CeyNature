import { checkVolume } from '../config/volume.ts'
import type { Request, Response } from 'express'
import { getPrismaClient } from '../services/prisma.ts'
import { env } from '../config/env.ts'

export function getHealth(_request: Request, response: Response) {
  response.status(200).json({
    status: 'ok',
    service: 'ceynature-tours-api',
    prelaunch: env.PRELAUNCH_MODE,
    timestamp: new Date().toISOString(),
  })
}

export async function getReadiness(_request: Request, response: Response) {
  try { checkVolume() } catch {
    response.status(503).json({ status: 'unavailable', storage: 'unavailable', prelaunch: true })
    return
  }
  let timeout: NodeJS.Timeout | undefined
  try {
    await Promise.race([
      getPrismaClient().$queryRaw`SELECT 1`,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error('Database readiness timeout')), 3000)
      }),
    ])
    response.status(200).json({ status: 'ok', database: 'connected', prelaunch: env.PRELAUNCH_MODE })
  } catch {
    response.status(503).json({ status: 'unavailable', database: 'unavailable', prelaunch: env.PRELAUNCH_MODE })
  } finally {
    clearTimeout(timeout)
  }
}
