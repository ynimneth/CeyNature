import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { sendError } from '../utils/api-response.ts'

export const notFoundHandler: RequestHandler = (_request, response) => {
  sendError(response, 404, 'NOT_FOUND', 'The requested resource was not found.')
}

export const apiErrorHandler: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) return next(error)
  if (error instanceof ZodError) {
    sendError(response, 400, 'VALIDATION_ERROR', 'Invalid request parameters.')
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
