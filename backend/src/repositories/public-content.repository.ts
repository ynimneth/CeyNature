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

export async function listTours(query: PublicListQuery) {
  const where: Prisma.TourWhereInput = { publicationStatus: publicStatus() }
  if (query.category) where.category = { equals: query.category, mode: 'insensitive' }
  if (query.featured !== undefined) where.featured = query.featured
  if (query.duration === 'short') where.durationDays = { lte: 7 }
  if (query.duration === 'medium') where.durationDays = { gt: 7, lte: 10 }
  if (query.duration === 'long') where.durationDays = { gt: 10 }
  if (query.destination) where.itineraryDays = { some: { destination: { name: { contains: query.destination, mode: 'insensitive' } } } }
  if (query.search) where.OR = [{ title: { contains: query.search, mode: 'insensitive' } }, { shortDescription: { contains: query.search, mode: 'insensitive' } }, { category: { contains: query.search, mode: 'insensitive' } }]
  const prisma = getPrismaClient()
  const [data, total] = await Promise.all([
    prisma.tour.findMany({ where, select: tourSelect, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], skip: (query.page - 1) * query.limit, take: query.limit }),
    prisma.tour.count({ where }),
  ])
  return { data, total }
}

export function findTour(slug: string) { return getPrismaClient().tour.findFirst({ where: { slug, publicationStatus: publicStatus() }, select: tourSelect }) }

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
