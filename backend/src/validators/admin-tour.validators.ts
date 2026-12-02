import { z } from 'zod'

export const id = z.uuid()
export const tourParams = z.object({ id })
const text = (max: number) => z.string().trim().min(1).max(max)
const items = z.array(text(300)).max(40)
const tourFields = {
  title: text(160), shortDescription: text(600), detailedDescription: text(12000),
  category: text(100), travelStyle: text(100),
  durationDays: z.number().int().min(1).max(60), durationNights: z.number().int().min(0).max(59),
  highlights: items, inclusions: items, exclusions: items,
}
const validateDuration = (value: { durationDays: number; durationNights: number }) =>
  value.durationNights === value.durationDays - 1
export const version = z.strictObject({ version: z.iso.datetime({ precision: 3 }) })
export const createTourInput = z.strictObject({
  ...tourFields,
  slug: text(100).toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  code: text(30).toUpperCase().regex(/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/),
}).refine(validateDuration, { path: ['durationNights'], message: 'Nights must be one fewer than days.' })
export const editTourInput = version.extend(tourFields)
  .refine(validateDuration, { path: ['durationNights'], message: 'Nights must be one fewer than days.' })
const day = z.strictObject({
  id: id.optional(), title: text(160), description: text(4000),
  destinationId: id.nullable(), activities: items,
  illustrativeAccommodation: text(300).nullable(),
})
export const itineraryInput = version.extend({
  days: z.array(day).max(60), removedIds: z.array(id).max(60),
})
export const listInput = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['DRAFT', 'ARCHIVED', 'PUBLISHED']).optional(),
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(100).optional(),
  sort: z.enum(['updated', 'title', 'duration']).default('updated'),
})
export const destinationsInput = z.strictObject({ search: z.string().trim().max(100).default('') })
export type CreateTourInput = z.infer<typeof createTourInput>
export type EditTourInput = z.infer<typeof editTourInput>
export type ItineraryInput = z.infer<typeof itineraryInput>
export type ListInput = z.infer<typeof listInput>
