import { adminApiBase, AuthApiError, getCsrfToken } from './auth-api'

export type TourStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type TourFields = {
  title: string; shortDescription: string; detailedDescription: string; category: string; travelStyle: string
  durationDays: number; durationNights: number; highlights: string[]; inclusions: string[]; exclusions: string[]
}
export type TourSummary = Pick<TourFields, 'title' | 'category' | 'durationDays' | 'durationNights'> & {
  id: string; slug: string; code: string; publicationStatus: TourStatus; updatedAt: string
  _count: { itineraryDays: number }
}
export type DayInput = {
  id?: string; title: string; description: string; destinationId: string | null
  activities: string[]; illustrativeAccommodation: string | null
}
export type DestinationOption = { id: string; name: string }
export type TourDay = DayInput & {
  id: string; dayNumber: number; sortOrder: number
  destination: (DestinationOption & { publicationStatus: TourStatus }) | null
}
export type TourDetail = TourSummary & TourFields & {
  coverMediaId?: string | null
  createdAt: string; coverImage: string | null; galleryImages: string[]; itineraryDays: TourDay[]
}
export type TourList = { data: TourSummary[]; meta: { page: number; limit: number; total: number; totalPages: number } }

async function request<T>(path: string, init: RequestInit = {}) {
  const response = await fetch(`${adminApiBase}/admin/tours${path}`, { ...init, credentials: 'include', cache: 'no-store' })
  const body = await response.json().catch(() => null)
  if (!response.ok || body?.success !== true) {
    const message = [400, 403, 404, 409, 413].includes(response.status) && typeof body?.error?.message === 'string'
      ? body.error.message : 'The tour request could not be completed.'
    throw new AuthApiError(response.status, message)
  }
  return body as T
}

export const listAdminTours = (query: string, signal: AbortSignal) => request<TourList>('?' + query, { signal })
export const getAdminTour = async (id: string, preview: boolean, signal: AbortSignal) =>
  (await request<{ data: TourDetail }>('/' + encodeURIComponent(id) + (preview ? '/preview' : ''), { signal })).data
export const searchDestinations = async (search: string, signal: AbortSignal) =>
  (await request<{ data: DestinationOption[] }>('/destination-options?' + new URLSearchParams({ search }), { signal })).data

export async function writeTour(path: string, method: 'POST' | 'PATCH' | 'PUT', body: object) {
  const { token } = await getCsrfToken()
  const response = await request<{ data: TourDetail }>(path, {
    method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify(body),
  })
  return response.data
}
