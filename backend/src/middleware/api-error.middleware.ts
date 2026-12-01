import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { sendError } from '../utils/api-response.ts'

export const notFoundHandler: RequestHandler = (_request, response) => {
  sendError(response, 404, 'NOT_FOUND', 'The requested resource was not found.')
}

export const apiErrorHandler: ErrorRequestHandler = (error, _request, response, next) => {
  void next
  if (error instanceof ZodError) {
    sendError(response, 400, 'VALIDATION_ERROR', 'Invalid request parameters.')
    return
  }

  console.error('Unhandled API error', error instanceof Error ? error.message : 'Unknown error')
  sendError(response, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.')
}
