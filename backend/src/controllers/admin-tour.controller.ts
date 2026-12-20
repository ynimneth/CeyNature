import type { Request, RequestHandler, Response } from 'express'
import { ZodError } from 'zod'
import { createAdminTourService, TourError } from '../services/admin-tour.service.ts'
import { createTourInput, destinationsInput, editTourInput, itineraryInput, listInput, tourParams, version } from '../validators/admin-tour.validators.ts'
import { sendError, sendPaginated, sendSuccess } from '../utils/api-response.ts'

export function handle(action: (request: Request, response: Response) => Promise<unknown>): RequestHandler {
  return async (request, response) => {
    try {
      await action(request, response)
    } catch (error) {
      if (error instanceof ZodError) {
        const issue = error.issues[0]
        // Zod includes caller-provided property names in unrecognized_keys messages.
        const message = issue?.path.length && issue.code !== 'unrecognized_keys'
          ? issue.path.join('.') + ': ' + issue.message : 'Unexpected or invalid request fields.'
        sendError(response, 400, 'VALIDATION_ERROR', message)
      } else if (error instanceof TourError) {
        sendError(response, error.status, error.code, error.message)
      } else {
        throw error
      }
    }
  }
}

export function createAdminTourController(service: ReturnType<typeof createAdminTourService>) {
  const detail = handle(async (request, response) => sendSuccess(response, await service.detail(tourParams.parse(request.params).id)))
  const transition = (archive: boolean) => handle(async (request, response) => sendSuccess(response,
    await service.transition(tourParams.parse(request.params).id, version.parse(request.body).version, archive, request.auth!.user.id)))
  return {
    detail,
    destinations: handle(async (request, response) => sendSuccess(response, await service.destinations(destinationsInput.parse(request.query).search))),
    list: handle(async (request, response) => {
      const query = listInput.parse(request.query)
      const { data, total } = await service.list(query)
      return sendPaginated(response, data, query.page, query.limit, total)
    }),
    create: handle(async (request, response) => sendSuccess(response, await service.create(createTourInput.parse(request.body), request.auth!.user.id), 201)),
    edit: handle(async (request, response) => sendSuccess(response, await service.edit(
      tourParams.parse(request.params).id, editTourInput.parse(request.body), request.auth!.user.id))),
    itinerary: handle(async (request, response) => sendSuccess(response, await service.saveItinerary(
      tourParams.parse(request.params).id, itineraryInput.parse(request.body), request.auth!.user.id))),
    archive: transition(true),
    restore: transition(false),
  }
}
