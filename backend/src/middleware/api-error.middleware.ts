import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { Prisma } from '../generated/prisma/client.ts'
import { sendError } from '../utils/api-response.ts'

export const notFoundHandler: RequestHandler = (_request, response) => {
  sendError(response, 404, 'NOT_FOUND', 'The requested resource was not found.')
}

export const apiErrorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  // Express identifies error middleware by its four-argument signature.
  void next
  if (response.headersSent) {
    // Express's default final handler logs the original error and stack.
    console.error('API response interrupted')
    response.destroy()
    return
  }
  if (error instanceof ZodError) {
    sendError(response, 400, 'VALIDATION_ERROR', 'Invalid request parameters.')
    return
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError &&
      ['P1001', 'P1002', 'P1017', 'P2024'].includes(error.code)) {
    sendError(response, 503, 'SERVICE_UNAVAILABLE', 'The data service is temporarily unavailable.')
    return
  }
  const status = typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined
  if (status === 400 || status === 413 || status === 415) {
    sendError(response, status, 'INVALID_REQUEST_BODY', 'The request body could not be accepted.')
    return
  }
  console.error('Unhandled API error')
  sendError(response, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.')
}
