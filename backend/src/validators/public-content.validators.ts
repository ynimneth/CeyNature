import { z } from 'zod'

const optionalText = (max: number) => z.string().trim().max(max).optional()

export const publicListQuerySchema = z.object({
  search: optionalText(100),
  category: optionalText(80),
  duration: z.enum(['short', 'medium', 'long']).optional(),
  destination: optionalText(80),
  featured: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
})

export const publicSlugSchema = z.object({
  slug: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
})

export type PublicListQuery = z.infer<typeof publicListQuerySchema>
