import { Prisma } from '../generated/prisma/client.ts'
import type { AdminTourRepository } from '../repositories/admin-tour.repository.ts'
import type { CreateTourInput, EditTourInput, ItineraryInput } from '../validators/admin-tour.validators.ts'

export class TourError extends Error {
  readonly status: 400 | 403 | 404 | 409
  readonly code: string
  constructor(status: TourError['status'], code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const tourActivityLabels = {
  TOUR_CREATED: 'Tour draft created', TOUR_UPDATED: 'Tour draft updated',
  TOUR_ARCHIVED: 'Tour archived', TOUR_RESTORED: 'Tour restored to draft',
  ITINERARY_DAY_ADDED: 'Itinerary day added', ITINERARY_DAY_UPDATED: 'Itinerary day updated',
  ITINERARY_DAY_REMOVED: 'Itinerary day removed', ITINERARY_REORDERED: 'Itinerary reordered',
  TOUR_DESTINATION_UPDATED: 'Itinerary destination updated',
} as const

function audit(tx: Prisma.TransactionClient, actorId: string, tourId: string, action: keyof typeof tourActivityLabels) {
  return tx.auditLog.create({ data: { actorId, entityId: tourId, entityType: 'Tour', action } })
}
const conflict = () => new TourError(409, 'TOUR_CONFLICT', 'This tour changed. Reload the saved version before trying again.')

export function createAdminTourService(repository: AdminTourRepository) {
  async function detail(id: string, tx?: Prisma.TransactionClient) {
    const record = await repository.detail(id, tx)
    if (!record) throw new TourError(404, 'TOUR_NOT_FOUND', 'Tour not found.')
    return record
  }

  async function claim(tx: Prisma.TransactionClient, id: string, version: string,
    from: 'DRAFT' | 'ARCHIVED', data: Prisma.TourUpdateManyMutationInput = {}) {
    const record = await tx.tour.findUnique({ where: { id }, select: { updatedAt: true, publicationStatus: true } })
    if (!record) throw new TourError(404, 'TOUR_NOT_FOUND', 'Tour not found.')
    if (record.updatedAt.toISOString() !== version) throw conflict()
    if (record.publicationStatus !== from) throw new TourError(409, 'TOUR_STATE', 'This action is unavailable for the current tour status.')
    const result = await tx.tour.updateMany({
      where: { id, updatedAt: record.updatedAt, publicationStatus: from },
      data: { ...data, updatedAt: new Date(Math.max(Date.now(), record.updatedAt.getTime() + 1)) },
    })
    if (!result.count) throw conflict()
  }

  return {
    detail,
    list: repository.list,
    destinations: repository.destinations,
    async create(input: CreateTourInput, actor: string) {
      try {
        return await repository.transaction(async tx => {
          const tour = await tx.tour.create({ data: { ...input, publicationStatus: 'DRAFT' }, select: { id: true } })
          await audit(tx, actor, tour.id, 'TOUR_CREATED')
          return detail(tour.id, tx)
        })
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new TourError(409, 'TOUR_IDENTIFIER_CONFLICT', 'That tour code or slug is already in use.')
        }
        throw error
      }
    },
    edit: (id: string, input: EditTourInput, actor: string) => repository.transaction(async tx => {
      const { version, ...data } = input
      await claim(tx, id, version, 'DRAFT', data)
      await audit(tx, actor, id, 'TOUR_UPDATED')
      return detail(id, tx)
    }),
    transition: (id: string, version: string, archive: boolean, actor: string) => repository.transaction(async tx => {
      await claim(tx, id, version, archive ? 'DRAFT' : 'ARCHIVED', { publicationStatus: archive ? 'ARCHIVED' : 'DRAFT' })
      await audit(tx, actor, id, archive ? 'TOUR_ARCHIVED' : 'TOUR_RESTORED')
      return detail(id, tx)
    }),
    saveItinerary: (id: string, input: ItineraryInput, actor: string) => repository.transaction(async tx => {
      await claim(tx, id, input.version, 'DRAFT')
      const current = (await detail(id, tx)).itineraryDays
      const existing = new Map(current.map(day => [day.id, day]))
      const retained = input.days.flatMap(day => day.id ? [day.id] : [])
      const allIds = [...retained, ...input.removedIds]
      if (new Set(allIds).size !== allIds.length || allIds.length !== existing.size || allIds.some(dayId => !existing.has(dayId))) {
        throw new TourError(400, 'ITINERARY_IDS', 'Each existing day must appear exactly once as retained or explicitly removed.')
      }
      const destinationIds = Array.from(new Set(input.days.flatMap(day => day.destinationId ? [day.destinationId] : [])))
      const destinations = destinationIds.length ? await tx.$queryRaw<{ id: string; publicationStatus: string }[]>`
        SELECT id, "publicationStatus" FROM "Destination" WHERE id IN (${Prisma.join(destinationIds)})
        ORDER BY id FOR SHARE
      ` : []
      const status = new Map(destinations.map(destination => [destination.id, destination.publicationStatus]))
      for (const day of input.days) {
        if (day.destinationId && (!status.has(day.destinationId) ||
          (status.get(day.destinationId) === 'ARCHIVED' && (!day.id || existing.get(day.id)?.destinationId !== day.destinationId)))) {
          throw new TourError(400, 'INVALID_DESTINATION', 'Select an available destination for each new association.')
        }
      }
      if (input.removedIds.length) {
        await tx.itineraryDay.deleteMany({ where: { tourId: id, id: { in: input.removedIds } } })
      }
      const moves = input.days.flatMap((day, index) => day.id && existing.get(day.id)?.dayNumber !== index + 1 ? [day.id] : [])
      const maximum = Math.max(input.days.length, ...current.map(day => day.dayNumber))
      for (const [index, dayId] of moves.entries()) {
        await tx.itineraryDay.update({ where: { id: dayId, tourId: id }, data: { dayNumber: maximum + index + 1 } })
      }
      const events = new Set<keyof typeof tourActivityLabels>()
      if (input.removedIds.length) events.add('ITINERARY_DAY_REMOVED')
      if (moves.length) events.add('ITINERARY_REORDERED')
      for (const [index, day] of input.days.entries()) {
        const { id: dayId, ...content } = day
        const position = index + 1
        if (!dayId) {
          await tx.itineraryDay.create({ data: { ...content, tourId: id, dayNumber: position, sortOrder: position } })
          events.add('ITINERARY_DAY_ADDED')
          if (content.destinationId) events.add('TOUR_DESTINATION_UPDATED')
          continue
        }
        const previous = existing.get(dayId)!
        const changed = previous.title !== content.title || previous.description !== content.description ||
          previous.illustrativeAccommodation !== content.illustrativeAccommodation ||
          previous.destinationId !== content.destinationId || JSON.stringify(previous.activities) !== JSON.stringify(content.activities)
        if (changed || previous.dayNumber !== position || previous.sortOrder !== position) {
          await tx.itineraryDay.update({ where: { id: dayId, tourId: id }, data: { ...content, dayNumber: position, sortOrder: position } })
          if (changed) events.add('ITINERARY_DAY_UPDATED')
          if (previous.destinationId !== content.destinationId) events.add('TOUR_DESTINATION_UPDATED')
          if (previous.sortOrder !== position) events.add('ITINERARY_REORDERED')
        }
      }
      for (const event of events) await audit(tx, actor, id, event)
      return detail(id, tx)
    }),
  }
}
