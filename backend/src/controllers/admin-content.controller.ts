import { handle } from './admin-tour.controller.ts'
import type { createContentService } from '../services/admin-content.service.ts'
import { contentCreateInput, contentEditInput, contentListInput, type ContentKind } from '../validators/admin-content.validators.ts'
import { tourParams, version } from '../validators/admin-tour.validators.ts'
import { sendPaginated, sendSuccess } from '../utils/api-response.ts'
import type { Request } from 'express'

export function createContentController(kind: ContentKind, service: ReturnType<typeof createContentService>) {
  const create = contentCreateInput(kind)
  const edit = contentEditInput(kind)
  const id = (request: Request) => tourParams.parse(request.params).id
  const transition = (operation: 'archive' | 'restore') => handle(async (request, response) => sendSuccess(response,
    await service.change(id(request), version.parse(request.body).version, {}, request.auth!.user.id, operation)))
  return {
    list: handle(async (request, response) => {
      const query = contentListInput.parse(request.query)
      const { data, total } = await service.list(query)
      return sendPaginated(response, data, query.page, query.limit, total)
    }),
    detail: handle(async (request, response) => sendSuccess(response, await service.detail(id(request)))),
    create: handle(async (request, response) => sendSuccess(response,
      await service.create(create.parse(request.body), request.auth!.user.id), 201)),
    edit: handle(async (request, response) => {
      const { version, ...data } = edit.parse(request.body)
      return sendSuccess(response, await service.change(id(request), version, data, request.auth!.user.id, 'edit'))
    }),
    archive: transition('archive'), restore: transition('restore'),
  }
}
