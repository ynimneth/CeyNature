import { getPrismaClient } from '../services/prisma.ts'
import { Prisma } from '../generated/prisma/client.ts'
import type { PublicListQuery } from '../validators/public-content.validators.ts'

const tourSelect = {
  id: true, code: true, slug: true, title: true, shortDescription: true, detailedDescription: true,
  durationDays: true, durationNights: true, category: true, travelStyle: true, coverImage: true,
  galleryImages: true, highlights: true, inclusions: true, exclusions: true, featured: true, publicationStatus: true,
  itineraryDays: { orderBy: { sortOrder: 'asc' }, select: { dayNumber: true, title: true, description: true, activities: true, illustrativeAccommodation: true, destination: { select: { id: true, name: true, slug: true } } } },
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

const visibility = (alias: 't' | 'd', entity: string, event: string) => {
  const row = Prisma.raw(alias)
  const published = Prisma.sql`${row}."publicationStatus" = 'PUBLISHED'`
  if (process.env.PRELAUNCH_MODE === 'false') return published
  return Prisma.sql`(${published} OR (${row}."publicationStatus" = 'DRAFT' AND NOT EXISTS (
    SELECT 1 FROM "AuditLog" a WHERE a."entityType" = ${entity}
      AND a."entityId" = ${row}.id AND a.action = ${event}
  )))`
}

const tourVisibility = () => visibility('t', 'Tour', 'TOUR_CREATED')
const destinationVisibility = () => visibility('d', 'Destination', 'DESTINATION_CREATED')

async function withoutPrivateDestinations<T extends {
  itineraryDays: { destination: { id: string; name: string; slug: string } | null }[]
}>(tx: Prisma.TransactionClient, tours: T[]) {
  const ids = [...new Set(tours.flatMap(tour => tour.itineraryDays.flatMap(day => day.destination ? [day.destination.id] : [])))]
  const visible = new Set(ids.length ? (await tx.$queryRaw<{ id: string }[]>`
    SELECT d.id FROM "Destination" d WHERE d.id IN (${Prisma.join(ids)}) AND ${destinationVisibility()}
  `).map(row => row.id) : [])
  return tours.map(tour => ({
    ...tour,
    itineraryDays: tour.itineraryDays.map(day => ({
      ...day,
      destination: day.destination && visible.has(day.destination.id)
        ? { name: day.destination.name, slug: day.destination.slug } : null,
    })),
  }))
}


export async function listTours(query: PublicListQuery) {
  const clauses = [tourVisibility()]
  if (query.category) clauses.push(Prisma.sql`lower(t.category) = lower(${query.category})`)
  if (query.featured !== undefined) clauses.push(Prisma.sql`t.featured = ${query.featured}`)
  if (query.duration === 'short') clauses.push(Prisma.sql`t."durationDays" <= 7`)
  if (query.duration === 'medium') clauses.push(Prisma.sql`t."durationDays" BETWEEN 8 AND 10`)
  if (query.duration === 'long') clauses.push(Prisma.sql`t."durationDays" > 10`)
  if (query.destination) clauses.push(Prisma.sql`EXISTS (
    SELECT 1 FROM "ItineraryDay" i JOIN "Destination" d ON d.id = i."destinationId"
    WHERE i."tourId" = t.id AND ${destinationVisibility()} AND d.name ILIKE ${'%' + query.destination + '%'}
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
    return { data: await withoutPrivateDestinations(tx, data), total: Number(total) }
  }, { isolationLevel: 'RepeatableRead' })
}

export async function findTour(slug: string) {
  const db = getPrismaClient()
  return db.$transaction(async tx => {
    const [record] = await tx.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM "Tour" t WHERE t.slug = ${slug} AND ${tourVisibility()}
    `
    const tour = record ? await tx.tour.findUnique({ where: { id: record.id }, select: tourSelect }) : null
    return tour ? (await withoutPrivateDestinations(tx, [tour]))[0] : null
  }, { isolationLevel: 'RepeatableRead' })
}

const publicCatalog = {
  destinations: { table: Prisma.sql`"Destination"`, entity: 'Destination', action: 'DESTINATION_CREATED',
    search: Prisma.sql`t.name`, summary: Prisma.sql`t."shortDescription"`, category: Prisma.sql`t.region`, order: Prisma.sql`t.name ASC` },
  experiences: { table: Prisma.sql`"Experience"`, entity: 'Experience', action: 'EXPERIENCE_CREATED',
    search: Prisma.sql`t.title`, summary: Prisma.sql`t."shortDescription"`, category: Prisma.sql`t.category`, order: Prisma.sql`t.title ASC` },
  journal: { table: Prisma.sql`"BlogPost"`, entity: 'BlogPost', action: 'JOURNAL_CREATED',
    search: Prisma.sql`t.title`, summary: Prisma.sql`t.excerpt`, category: Prisma.sql`t.category`,
    order: Prisma.sql`t."publishedAt" DESC, t."createdAt" DESC` },
}
type Catalog = keyof typeof publicCatalog

async function catalogList<T>(kind: Catalog, query: PublicListQuery, read: (tx: Prisma.TransactionClient, ids: string[]) => Promise<T[]>) {
  const config = publicCatalog[kind]
  const clauses = [visibility('t', config.entity, config.action)]
  if (query.category) clauses.push(Prisma.sql`${config.category} ILIKE ${'%' + query.category + '%'}`)
  if (query.search) {
    const term = '%' + query.search + '%'
    const category = kind === 'journal' ? '%' + (query.category ?? query.search) + '%' : term
    clauses.push(Prisma.sql`(${config.search} ILIKE ${term} OR ${config.category} ILIKE ${category} OR ${config.summary} ILIKE ${term})`)
  }
  const where = Prisma.join(clauses, ' AND ')
  return getPrismaClient().$transaction(async tx => {
    const [{ total }] = await tx.$queryRaw<[{ total: bigint }]>`SELECT count(*) AS total FROM ${config.table} t WHERE ${where}`
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM ${config.table} t WHERE ${where}
      ORDER BY ${config.order}, t.id ASC OFFSET ${(query.page - 1) * query.limit} LIMIT ${query.limit}
    `
    const ids = rows.map(row => row.id)
    return { data: await read(tx, ids), total: Number(total) }
  }, { isolationLevel: 'RepeatableRead' })
}

async function catalogDetail<T>(kind: Catalog, slug: string, read: (tx: Prisma.TransactionClient, id: string) => Promise<T>) {
  const config = publicCatalog[kind]
  return getPrismaClient().$transaction(async tx => {
    const [row] = await tx.$queryRaw<{ id: string }[]>`
      SELECT t.id FROM ${config.table} t WHERE t.slug = ${slug} AND ${visibility('t', config.entity, config.action)}
    `
    return row ? read(tx, row.id) : null
  }, { isolationLevel: 'RepeatableRead' })
}

export const listDestinations = (query: PublicListQuery) => catalogList('destinations', query,
  (tx, ids) => tx.destination.findMany({ where: { id: { in: ids } }, select: destinationSelect, orderBy: [{ name: 'asc' }, { id: 'asc' }] }))
export const findDestination = (slug: string) => catalogDetail('destinations', slug,
  (tx, id) => tx.destination.findUnique({ where: { id }, select: destinationSelect }))
export const listExperiences = (query: PublicListQuery) => catalogList('experiences', query,
  (tx, ids) => tx.experience.findMany({ where: { id: { in: ids } }, select: experienceSelect, orderBy: [{ title: 'asc' }, { id: 'asc' }] }))
export const findExperience = (slug: string) => catalogDetail('experiences', slug,
  (tx, id) => tx.experience.findUnique({ where: { id }, select: experienceSelect }))
export const listBlogPosts = (query: PublicListQuery) => catalogList('journal', query,
  (tx, ids) => tx.blogPost.findMany({ where: { id: { in: ids } }, select: blogSelect, orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }, { id: 'asc' }] }))
export const findBlogPost = (slug: string) => catalogDetail('journal', slug,
  (tx, id) => tx.blogPost.findUnique({ where: { id }, select: blogSelect }))
