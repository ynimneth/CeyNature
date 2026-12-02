import type { Prisma } from '../generated/prisma/client.ts'
import type { ListInput } from '../validators/admin-tour.validators.ts'
import { getPrismaClient } from '../services/prisma.ts'

const listSelect = {
  id: true, slug: true, code: true, title: true, durationDays: true, durationNights: true,
  category: true, publicationStatus: true, updatedAt: true,
  _count: { select: { itineraryDays: true } },
} satisfies Prisma.TourSelect

const detailSelect = {
  coverMediaId: true,
  ...listSelect, shortDescription: true, detailedDescription: true, travelStyle: true,
  highlights: true, inclusions: true, exclusions: true, coverImage: true, galleryImages: true, createdAt: true,
  itineraryDays: {
    orderBy: [{ sortOrder: 'asc' }, { dayNumber: 'asc' }],
    select: { id: true, dayNumber: true, sortOrder: true, title: true, description: true, activities: true,
      illustrativeAccommodation: true, destinationId: true,
      destination: { select: { id: true, name: true, publicationStatus: true } } },
  },
} satisfies Prisma.TourSelect
const sortFields = {
  updated: { updatedAt: 'desc' }, title: { title: 'asc' }, duration: { durationDays: 'asc' },
} satisfies Record<ListInput['sort'], Prisma.TourOrderByWithRelationInput>

export function createAdminTourRepository(client = getPrismaClient) {
  return {
    async list(query: ListInput) {
      const term = query.search
      const where: Prisma.TourWhereInput = {
        publicationStatus: query.status,
        category: query.category ? { equals: query.category, mode: 'insensitive' } : undefined,
        OR: term ? [
          { title: { contains: term, mode: 'insensitive' } }, { slug: { contains: term, mode: 'insensitive' } },
          { code: { contains: term, mode: 'insensitive' } }, { category: { contains: term, mode: 'insensitive' } },
        ] : undefined,
      }
      const db = client()
      const [data, total] = await db.$transaction([
        db.tour.findMany({ where, select: listSelect, orderBy: [sortFields[query.sort], { id: 'asc' }],
          skip: (query.page - 1) * query.limit, take: query.limit }),
        db.tour.count({ where }),
      ], { isolationLevel: 'RepeatableRead' })
      return { data, total }
    },
    detail: (id: string, db: Prisma.TransactionClient = client()) => db.tour.findUnique({ where: { id }, select: detailSelect }),
    destinations: (search: string) => client().destination.findMany({
      where: { publicationStatus: { not: 'ARCHIVED' }, name: { contains: search, mode: 'insensitive' } },
      orderBy: [{ name: 'asc' }, { id: 'asc' }], take: 30, select: { id: true, name: true },
    }),
    transaction: <T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) => client().$transaction(callback),
  }
}

export type AdminTourRepository = ReturnType<typeof createAdminTourRepository>
