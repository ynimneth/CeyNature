import type { Request, Response } from 'express'

export function getHealth(_request: Request, response: Response) {
  response.status(200).json({
    status: 'ok',
    service: 'ceynature-tours-api',
    prelaunch: true,
    timestamp: new Date().toISOString(),
  })
}
