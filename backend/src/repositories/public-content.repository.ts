import { getPrismaClient } from '../services/prisma.ts'
import { PublicationStatus, Prisma } from '../generated/prisma/client.ts'
import type { PublicListQuery } from '../validators/public-content.validators.ts'

const publicStatus = (): Prisma.EnumPublicationStatusFilter => ({
  in: process.env.PRELAUNCH_MODE === 'false' ? [PublicationStatus.PUBLISHED] : [PublicationStatus.DRAFT, PublicationStatus.PUBLISHED],
})

const tourSelect = {
  id: true, code: true, slug: true, title: true, shortDescription: true, detailedDescription: true,
  durationDays: true, durationNights: true, category: true, travelStyle: true, coverImage: true,
  galleryImages: true, highlights: true, inclusions: true, exclusions: true, featured: true, publicationStatus: true,
  itineraryDays: { orderBy: { sortOrder: 'asc' }, select: { dayNumber: true, title: true, description: true, activities: true, illustrativeAccommodation: true, destination: { select: { name: true, slug: true } } } },
} satisfies Prisma.TourSelect

const destinationSelect = {
  id: true, slug: true, name: true, region: true, shortDescription: true, detailedDescription: true,
  attractions: true, travelSeason: true, imageReferences: true, publicationStatus: true,
} satisfies Prisma.DestinationSelect

const experienceSelect = {
  id: true, slug: true, title: true, category: true, shortDescription: true, detailedDescription: true,
  imageReferences: true, publicationStatus: true,
} satisfies Prisma.ExperienceSelect

const blogSelect = {
  id: true, slug: true, title: true, excerpt: true, content: true, coverImage: true, category: true,
  seoTitle: true, seoDescription: true, publishedAt: true, publicationStatus: true,
} satisfies Prisma.BlogPostSelect

// Preserve the legacy local draft catalog while keeping drafts created in the admin module private.
const localTourVisibility = Prisma.sql`(
  t."publicationStatus" = 'PUBLISHED'
  OR (t."publicationStatus" = 'DRAFT' AND NOT EXISTS (
    SELECT 1 FROM "AuditLog" a WHERE a."entityType" = 'Tour'
      AND a."entityId" = t.id AND a.action = 'TOUR_CREATED'
  ))
)`

const tourVisibility = () => process.env.PRELAUNCH_MODE === 'false'
  ? Prisma.sql`t."publicationStatus" = 'PUBLISHED'`
  : localTourVisibility

export async function listTours(query: PublicListQuery) {
  const clauses = [tourVisibility()]
  if (query.category) clauses.push(Prisma.sql`lower(t.category) = lower(${query.category})`)
  if (query.featured !== undefined) clauses.push(Prisma.sql`t.featured = ${query.featured}`)
  if (query.duration === 'short') clauses.push(Prisma.sql`t."durationDays" <= 7`)
  if (query.duration === 'medium') clauses.push(Prisma.sql`t."durationDays" BETWEEN 8 AND 10`)
  if (query.duration === 'long') clauses.push(Prisma.sql`t."durationDays" > 10`)
  if (query.destination) clauses.push(Prisma.sql`EXISTS (
    SELECT 1 FROM "ItineraryDay" i JOIN "Destination" d ON d.id = i."destinationId"
    WHERE i."tourId" = t.id AND d.name ILIKE ${'%' + query.destination + '%'}
  )`)
  if (query.search) {
    const term = '%' + query.search + '%'
    clauses.push(Prisma.sql`(t.title ILIKE ${term} OR t."shortDescription" ILIKE ${term} OR t.category ILIKE ${term})`)
  }
  const where = Prisma.join(clauses, ' AND ')
  return getPrismaClient().$transaction(async tx => {
    const [{ total }] = await tx.$queryRaw<[{ total: bigint }]>`SELECT count(*) AS total FROM "Tour" t WHERE ${where}`
    const ids = await tx.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM "Tour" t WHERE ${where}
      ORDER BY t.featured DESC, t."createdAt" DESC, t.id ASC
      OFFSET ${(query.page - 1) * query.limit} LIMIT ${query.limit}
    `
    const data = await tx.tour.findMany({ where: { id: { in: ids.map(row => row.id) } },
      select: tourSelect, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }] })
    return { data, total: Number(total) }
  }, { isolationLevel: 'RepeatableRead' })
}

export async function findTour(slug: string) {
  const db = getPrismaClient()
  return db.$transaction(async tx => {
    const [record] = await tx.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM "Tour" t WHERE t.slug = ${slug} AND ${tourVisibility()}
    `
    return record ? tx.tour.findUnique({ where: { id: record.id }, select: tourSelect }) : null
  }, { isolationLevel: 'RepeatableRead' })
}

export async function listDestinations(query: PublicListQuery) {
  const where: Prisma.DestinationWhereInput = { publicationStatus: publicStatus() }
  if (query.search) where.OR = [{ name: { contains: query.search, mode: 'insensitive' } }, { region: { contains: query.search, mode: 'insensitive' } }, { shortDescription: { contains: query.search, mode: 'insensitive' } }]
  if (query.category) where.region = { contains: query.category, mode: 'insensitive' }
  const prisma = getPrismaClient()
  const [data, total] = await Promise.all([
    prisma.destination.findMany({ where, select: destinationSelect, orderBy: { name: 'asc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.destination.count({ where }),
  ])
  return { data, total }
}

export function findDestination(slug: string) { return getPrismaClient().destination.findFirst({ where: { slug, publicationStatus: publicStatus() }, select: destinationSelect }) }

export async function listExperiences(query: PublicListQuery) {
  const where: Prisma.ExperienceWhereInput = { publicationStatus: publicStatus() }
  if (query.search) where.OR = [{ title: { contains: query.search, mode: 'insensitive' } }, { category: { contains: query.search, mode: 'insensitive' } }, { shortDescription: { contains: query.search, mode: 'insensitive' } }]
  if (query.category) where.category = { contains: query.category, mode: 'insensitive' }
  const prisma = getPrismaClient()
  const [data, total] = await Promise.all([
    prisma.experience.findMany({ where, select: experienceSelect, orderBy: { title: 'asc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.experience.count({ where }),
  ])
  return { data, total }
}

export function findExperience(slug: string) { return getPrismaClient().experience.findFirst({ where: { slug, publicationStatus: publicStatus() }, select: experienceSelect }) }

export async function listBlogPosts(query: PublicListQuery) {
  const where: Prisma.BlogPostWhereInput = { publicationStatus: publicStatus() }
  if (query.search) where.OR = [{ title: { contains: query.search, mode: 'insensitive' } }, { category: { contains: query.category ?? query.search, mode: 'insensitive' } }, { excerpt: { contains: query.search, mode: 'insensitive' } }]
  if (query.category) where.category = { contains: query.category, mode: 'insensitive' }
  const prisma = getPrismaClient()
  const [data, total] = await Promise.all([
    prisma.blogPost.findMany({ where, select: blogSelect, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.blogPost.count({ where }),
  ])
  return { data, total }
}

export function findBlogPost(slug: string) { return getPrismaClient().blogPost.findFirst({ where: { slug, publicationStatus: publicStatus() }, select: blogSelect }) }
