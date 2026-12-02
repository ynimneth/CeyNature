import type { Prisma } from '../generated/prisma/client.ts'
import { contentModels, type ContentRepository } from '../repositories/admin-content.repository.ts'
import type { ContentKind } from '../validators/admin-content.validators.ts'
import { TourError } from './admin-tour.service.ts'

const labels = { destinations: 'Destination', experiences: 'Experience', journal: 'Journal article' } as const
const actions = { CREATED: 'draft created', UPDATED: 'draft updated', ARCHIVED: 'archived', RESTORED: 'restored to draft' }
export const contentActivityLabels = Object.fromEntries(Object.entries(contentModels).flatMap(([kind, model]) =>
  Object.entries(actions).map(([event, action]) => [model.event + '_' + event, labels[kind as ContentKind] + ' ' + action])))
const conflict = () => new TourError(409, 'CONTENT_CONFLICT', 'This record changed. Reload the saved version before trying again.')

export function createContentService(kind: ContentKind, repo: ContentRepository) {
  const config = contentModels[kind]
  const audit = (tx: Prisma.TransactionClient, actorId: string, entityId: string, action: keyof typeof actions) =>
    tx.auditLog.create({ data: { actorId, entityId, entityType: config.table, action: config.event + '_' + action } })
  async function detail(id: string, tx?: Prisma.TransactionClient) {
    const record = await repo.detail(id, tx)
    if (!record) throw new TourError(404, 'CONTENT_NOT_FOUND', 'Content record not found.')
    return record
  }
  return {
    list: repo.list, detail,
    async create(input: Record<string, string | string[] | null>, actor: string) {
      return repo.transaction(async tx => {
        const id = await repo.create(tx, input)
        if (!id) throw new TourError(409, 'CONTENT_SLUG_CONFLICT', 'That slug is already in use.')
        await audit(tx, actor, id, 'CREATED')
        return detail(id, tx)
      })
    },
    change(id: string, version: string, changes: Record<string, string | string[] | null>, actor: string,
      operation: 'edit' | 'archive' | 'restore') {
      return repo.transaction(async tx => {
        const record = await detail(id, tx)
        if (record.updatedAt.toISOString() !== version) throw conflict()
        const expected = operation === 'restore' ? 'ARCHIVED' : 'DRAFT'
        if (record.publicationStatus !== expected) {
          throw new TourError(409, 'CONTENT_STATE', 'This action is unavailable for the current status.')
        }
        if (!await repo.claim(tx, record, changes, operation === 'archive' ? 'ARCHIVED' : operation === 'restore' ? 'DRAFT' : undefined)) {
          throw conflict()
        }
        if (kind === 'destinations' && operation === 'archive' && await tx.itineraryDay.count({ where: { destinationId: id } })) {
          throw new TourError(409, 'DESTINATION_IN_USE', 'This destination is linked to a tour itinerary. Remove those links before archiving.')
        }
        await audit(tx, actor, id, operation === 'edit' ? 'UPDATED' : operation === 'archive' ? 'ARCHIVED' : 'RESTORED')
        return detail(id, tx)
      })
    },
  }
}
