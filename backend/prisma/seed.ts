import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient, PublicationStatus } from '../src/generated/prisma/client.ts'
import { destinations, experiences, journalPosts, tours } from '../../frontend/src/data/content.ts'

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required to seed the development database.')
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })
const destinationIds = new Map<string, string>()

const durationParts = (duration: string) => {
  const match = duration.match(/(\d+) days \/ (\d+) nights/)
  return { days: Number(match?.[1] ?? 1), nights: Number(match?.[2] ?? 0) }
}

async function seedTours() {
  for (const tour of tours) {
    const duration = durationParts(tour.duration)
    const saved = await prisma.tour.upsert({
      where: { code: tour.id },
      update: {
        title: tour.title,
        shortDescription: tour.description,
        durationDays: duration.days,
        durationNights: duration.nights,
        category: tour.category,
        travelStyle: tour.travelStyle,
        highlights: tour.highlights,
        inclusions: tour.inclusions,
        exclusions: tour.exclusions,
      },
      create: {
        code: tour.id,
        slug: tour.slug,
        title: tour.title,
        shortDescription: tour.description,
        detailedDescription: `${tour.description} This is illustrative Phase 03 content pending owner review.`,
        durationDays: duration.days,
        durationNights: duration.nights,
        category: tour.category,
        travelStyle: tour.travelStyle,
        galleryImages: [],
        highlights: tour.highlights,
        inclusions: ['Illustrative itinerary planning', 'Draft route discussion'],
        exclusions: ['Confirmed accommodation', 'Live availability', 'Commercial pricing'],
        publicationStatus: PublicationStatus.DRAFT,
        featured: tour.id === 'CT-001' || tour.id === 'CT-002',
      },
    })

    for (const [index, itineraryTitle] of tour.itinerary.entries()) {
      const destination = destinationIds.get(tour.destinations[index] ?? '')
      await prisma.itineraryDay.upsert({
        where: { tourId_dayNumber: { tourId: saved.id, dayNumber: index + 1 } },
        update: destination ? { destinationId: destination } : {},
        create: {
          tourId: saved.id,
          destinationId: destination,
          dayNumber: index + 1,
          title: itineraryTitle,
          description: 'Illustrative itinerary day pending owner and supplier validation.',
          activities: [],
          illustrativeAccommodation: 'Illustrative accommodation information only.',
          sortOrder: index + 1,
        },
      })
    }
  }
}

async function seedDestinations() {
  for (const destination of destinations) {
    const saved = await prisma.destination.upsert({
      where: { slug: destination.slug },
      update: {},
      create: {
        slug: destination.slug,
        name: destination.name,
        region: destination.region,
        shortDescription: destination.introduction,
        detailedDescription: `${destination.introduction} This draft destination note requires factual review before publication.`,
        attractions: destination.attractions,
        travelSeason: destination.season,
        imageReferences: [],
        publicationStatus: PublicationStatus.DRAFT,
      },
    })
    destinationIds.set(destination.name, saved.id)
  }
}

async function seedExperiences() {
  for (const experience of experiences) {
    await prisma.experience.upsert({
      where: { slug: experience.slug },
      update: {},
      create: {
        slug: experience.slug,
        title: experience.title,
        category: experience.tone,
        shortDescription: experience.description,
        detailedDescription: `${experience.description} This is illustrative content pending owner review.`,
        imageReferences: [],
        publicationStatus: PublicationStatus.DRAFT,
      },
    })
  }
}

async function seedBlog() {
  for (const post of journalPosts) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: {},
      create: {
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        content: `${post.excerpt}\n\nDraft editorial content for owner and factual review before publication.`,
        category: post.category,
        seoTitle: post.title,
        seoDescription: post.excerpt,
        publicationStatus: PublicationStatus.DRAFT,
      },
    })
  }
}

async function seedSettings() {
  await prisma.businessSettings.upsert({
    where: { id: '00000000-0000-0000-0000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-0000-0000-000000000001',
      businessName: 'Ceynature Tours',
      brandConfiguration: { primary: '#123D35', background: '#F7F4EC', secondary: '#5B8C3A', accent: '#D6AD65' },
      prelaunchMode: true,
      defaultCurrency: 'LKR',
      timezone: 'Asia/Colombo',
    },
  })
}

try {
  await seedDestinations()
  await seedTours()
  await seedExperiences()
  await seedBlog()
  await seedSettings()
  const [tourCount, destinationCount, experienceCount, blogCount] = await Promise.all([
    prisma.tour.count(),
    prisma.destination.count(),
    prisma.experience.count(),
    prisma.blogPost.count(),
  ])
  console.log(JSON.stringify({ seeded: true, tours: tourCount, destinations: destinationCount, experiences: experienceCount, blogPosts: blogCount }))
} finally {
  await prisma.$disconnect()
}
