import type { Destination, Experience, JournalPost, Tour } from '../types/content'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1'

type ApiResponse<T> = { success: true; data: T } | { success: false; error: { code: string; message: string } }
type PaginatedResponse<T> = { success: true; data: T[]; meta: { page: number; limit: number; total: number; totalPages: number } }

type ApiTour = {
  id: string; code: string; slug: string; title: string; shortDescription: string; detailedDescription: string
  durationDays: number; durationNights: number; category: string; travelStyle: string; coverImage: string | null
  galleryImages: string[]; highlights: string[]; inclusions: string[]; exclusions: string[]; featured: boolean
  itineraryDays: { dayNumber: number; title: string; description: string; activities: string[]; illustrativeAccommodation: string | null; destination: { name: string; slug: string } | null }[]
}

export type TourFilters = { query?: string; category?: string; duration?: 'short' | 'medium' | 'long'; destination?: string }

type ApiDestination = { id: string; slug: string; name: string; region: string; shortDescription: string; detailedDescription: string; attractions: string[]; travelSeason: string; imageReferences: string[] }
type ApiExperience = { id: string; slug: string; title: string; category: string; shortDescription: string; detailedDescription: string; imageReferences: string[] }
type ApiBlogPost = { id: string; slug: string; title: string; excerpt: string; content: string; coverImage: string | null; category: string; seoTitle: string | null; seoDescription: string | null; publishedAt: string | null }

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { signal, headers: { Accept: 'application/json' } })
  const payload = await response.json() as ApiResponse<T>
  if (!response.ok || !payload.success) throw new Error(!payload.success ? payload.error.message : 'The content service is unavailable.')
  return payload.data
}

async function requestPage<T>(path: string, signal?: AbortSignal) {
  const response = await fetch(`${API_BASE_URL}${path}`, { signal, headers: { Accept: 'application/json' } })
  const payload = await response.json() as PaginatedResponse<T> | { success: false; error: { message: string } }
  if (!response.ok || !payload.success) throw new Error(!payload.success ? payload.error.message : 'The content service is unavailable.')
  return payload
}

function mapTour(item: ApiTour): Tour {
  return {
    id: item.code,
    slug: item.slug,
    title: item.title,
    duration: `${item.durationDays} days / ${item.durationNights} nights`,
    category: item.category,
    description: item.shortDescription,
    destinations: item.itineraryDays.flatMap((day) => day.destination ? [day.destination.name] : []),
    highlights: item.highlights,
    itinerary: item.itineraryDays.map((day) => day.title),
    inclusions: item.inclusions,
    exclusions: item.exclusions,
    season: 'Seasonality and route timing require owner and local validation.',
    accessibility: 'Accessibility requirements must be reviewed route by route before any future quotation.',
    travelStyle: item.travelStyle,
    illustrative: true,
  }
}

function mapDestination(item: ApiDestination): Destination {
  return { slug: item.slug, name: item.name, region: item.region, introduction: item.shortDescription, attractions: item.attractions, experiences: [], season: item.travelSeason }
}

function mapExperience(item: ApiExperience): Experience {
  return { slug: item.slug, title: item.title, description: item.shortDescription, destinations: [], tone: item.category }
}

function mapPost(item: ApiBlogPost): JournalPost {
  return { slug: item.slug, title: item.title, excerpt: item.excerpt, category: item.category, readTime: 'Draft article' }
}

export async function fetchTours(signal?: AbortSignal, filters: TourFilters = {}) {
  const params = new URLSearchParams({ limit: '50' })
  if (filters.query) params.set('search', filters.query)
  if (filters.category) params.set('category', filters.category)
  if (filters.duration) params.set('duration', filters.duration)
  if (filters.destination) params.set('destination', filters.destination)
  const result = await requestPage<ApiTour>(`/tours?${params.toString()}`, signal)
  return { ...result, data: result.data.map(mapTour) }
}

export async function fetchTour(slug: string, signal?: AbortSignal) { return mapTour(await request<ApiTour>(`/tours/${encodeURIComponent(slug)}`, signal)) }
export async function fetchDestinations(signal?: AbortSignal) { const result = await requestPage<ApiDestination>('/destinations?limit=50', signal); return { ...result, data: result.data.map(mapDestination) } }
export async function fetchDestination(slug: string, signal?: AbortSignal) { return mapDestination(await request<ApiDestination>(`/destinations/${encodeURIComponent(slug)}`, signal)) }
export async function fetchExperiences(signal?: AbortSignal) { const result = await requestPage<ApiExperience>('/experiences?limit=50', signal); return { ...result, data: result.data.map(mapExperience) } }
export async function fetchExperience(slug: string, signal?: AbortSignal) { return mapExperience(await request<ApiExperience>(`/experiences/${encodeURIComponent(slug)}`, signal)) }
export async function fetchJournal(signal?: AbortSignal) { const result = await requestPage<ApiBlogPost>('/blog?limit=50', signal); return { ...result, data: result.data.map(mapPost) } }
export async function fetchPost(slug: string, signal?: AbortSignal) { return mapPost(await request<ApiBlogPost>(`/blog/${encodeURIComponent(slug)}`, signal)) }
