import { z } from 'zod'
import { getPrismaClient } from './prisma.ts'
import { TourError } from './admin-tour.service.ts'
import { contentCreateInput, contentKinds } from '../validators/admin-content.validators.ts'
import { createTourInput, itineraryInput, version } from '../validators/admin-tour.validators.ts'

const target = version.extend({
  kind: z.enum(['tours', ...contentKinds]), id: z.uuid(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100),
})
export const decision = z.discriminatedUnion('action', [
  target.extend({ action: z.literal('PUBLISH'), approvedFacts: z.literal(true),
    approvedImageRights: z.literal(true), informationalOnly: z.literal(true),
    reviewId: z.string().regex(/^[A-Z0-9-]{6,64}$/) }),
  target.extend({ action: z.literal('WITHDRAW') }),
])

function conflict(): never {
  throw new TourError(409, 'PUBLICATION_CONFLICT', 'Review the current version, links and publication eligibility.')
}

export function eligibleText(record: object) {
  return !/(?:https?:|data:|file:|\/\/|[<>]|\.media-storage|\/api\/|\/var\/data|\.(?:webp|png|jpe?g)\b)/i.test(JSON.stringify(record))
}

export async function changePublication(input: z.infer<typeof decision>, actorId: string) {
  const { kind, id, slug } = input
  const publish = input.action === 'PUBLISH'
  const updatedAt = new Date(input.version)
  const where = { id, slug, updatedAt, publicationStatus: publish ? 'DRAFT' as const : 'PUBLISHED' as const }
  const data = { publicationStatus: publish ? 'PUBLISHED' as const : 'DRAFT' as const,
    updatedAt: new Date(Math.max(Date.now(), updatedAt.getTime() + 1)) }
  return getPrismaClient().$transaction(async tx => {
    const owner = await tx.user.findFirst({ where: { id: actorId, role: 'OWNER', status: 'ACTIVE',
      activation: { is: null } }, select: { id: true } })
    if (!owner) conflict()
    if (kind === 'tours') {
      const tour = await tx.tour.findFirst({ where, include: { itineraryDays: { orderBy: { sortOrder: 'asc' },
        include: { destination: { select: { publicationStatus: true } } } } } })
      if (!tour) conflict()
      if (publish) {
        const days = tour.itineraryDays
        const fields = z.object(createTourInput.shape).parse(tour)
        createTourInput.parse(fields)
        const dayInput = itineraryInput.shape.days.element
        if (tour.coverMediaId || tour.coverImage || tour.galleryImages.length || !eligibleText(tour) ||
          days.length !== tour.durationDays || days.some((day, i) => day.dayNumber !== i + 1 ||
            day.sortOrder !== i + 1 || !z.object(dayInput.shape).safeParse(day).success ||
            (day.destinationId && day.destination?.publicationStatus !== 'PUBLISHED'))) conflict()
      }
      if (!(await tx.tour.updateMany({ where, data })).count) conflict()
    } else {
      const row = kind === 'destinations' ? await tx.destination.findFirst({ where })
        : kind === 'experiences' ? await tx.experience.findFirst({ where }) : await tx.blogPost.findFirst({ where })
      if (!row) conflict()
      if (publish) {
        z.object(contentCreateInput(kind).shape).parse(row)
        if (row.coverMediaId || !eligibleText(row) || ('coverImage' in row ? row.coverImage : row.imageReferences.length)) conflict()
      }
      if (kind === 'destinations' && !publish && await tx.itineraryDay.findFirst({
        where: { destinationId: id, tour: { publicationStatus: 'PUBLISHED' } }, select: { id: true },
      })) conflict()
      const result = kind === 'destinations' ? await tx.destination.updateMany({ where, data })
        : kind === 'experiences' ? await tx.experience.updateMany({ where, data })
        : await tx.blogPost.updateMany({ where, data: { ...data, publishedAt: publish ? data.updatedAt : null } })
      if (!result.count) conflict()
    }
    const entityType = { tours: 'Tour', destinations: 'Destination', experiences: 'Experience', journal: 'BlogPost' }[kind]
    await tx.auditLog.create({ data: { actorId, entityType, entityId: id,
      action: publish ? 'CONTENT_PUBLISHED' : 'CONTENT_WITHDRAWN',
      changeMetadata: { version: input.version, ...(publish && { reviewId: input.reviewId }) } } })
    return { id, ...data }
  }, { isolationLevel: 'Serializable' })
}
