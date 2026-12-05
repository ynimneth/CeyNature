import type { Request } from 'express'
import type { z } from 'zod'
import { handle } from './admin-tour.controller.ts'
import { sendPaginated, sendSuccess } from '../utils/api-response.ts'
import type { BusinessActor } from '../services/business-shared.ts'

export function businessList<Q extends { page: number; limit: number }>(
  schema: z.ZodType<Q>,
  list: (query: Q, request: Request) => Promise<{ data: unknown[]; total: number }>,
) {
  return handle(async (request, response) => {
    const query = schema.parse(request.query)
    const { data, total } = await list(query, request)
    sendPaginated(response, data, query.page, query.limit, total)
  })
}

export function businessMutation<T>(
  schema: z.ZodType<T>,
  change: (input: T, actor: BusinessActor, request: Request) => Promise<unknown>,
  status = 200,
) {
  return handle(async (request, response) => {
    const data = await change(schema.parse(request.body), request.auth!.user, request)
    sendSuccess(response, data, status)
  })
}

export function businessDetail(read: (request: Request) => Promise<unknown>) {
  return handle(async (request, response) => sendSuccess(response, await read(request)))
}
