import type { Response } from 'express'

export function sendSuccess<T>(response: Response, data: T, status = 200) {
  return response.status(status).json({ success: true, data })
}

export function sendPaginated<T>(response: Response, data: T[], page: number, limit: number, total: number) {
  return response.status(200).json({
    success: true,
    data,
    meta: { page, limit, total, totalPages: total === 0 ? 0 : Math.ceil(total / limit) },
  })
}

export function sendError(response: Response, status: number, code: string, message: string) {
  return response.status(status).json({ success: false, error: { code, message } })
}
