import { z } from 'zod'
import { adminApiBase, AuthApiError, getCsrfToken } from './auth-api'

export type ContentKind = 'destinations' | 'experiences' | 'journal'
const base = z.object({
  id: z.uuid(), slug: z.string(), publicationStatus: z.enum(['DRAFT','PUBLISHED','ARCHIVED']),
  updatedAt: z.iso.datetime(), itineraryCount: z.number().int().nonnegative().optional(),
})
const summary = base.extend({ label: z.string(), category: z.string() })
const detail = base.extend({ createdAt: z.iso.datetime(), coverMediaId: z.uuid().nullish() })
const text = z.string()
const detailSchemas = {
  destinations: detail.extend({ name: text, region: text, shortDescription: text, detailedDescription: text,
    travelSeason: text, attractions: z.array(text), imageReferences: z.array(text) }),
  experiences: detail.extend({ title: text, category: text, shortDescription: text, detailedDescription: text, imageReferences: z.array(text) }),
  journal: detail.extend({ title: text, category: text, excerpt: text, content: text, coverImage: text.nullable(),
    seoTitle: text.nullable(), seoDescription: text.nullable(), publishedAt: z.iso.datetime().nullable() }),
}

export type ContentRecord = z.infer<typeof detailSchemas[ContentKind]>
const listSchema = z.object({ success: z.literal(true), data: z.array(summary),
  meta: z.object({ total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative(), page: z.number().int().positive() }) })

async function request(kind: ContentKind, path: string, options: RequestInit) {
  const response = await fetch(adminApiBase + '/admin/' + kind + path, { ...options, credentials: 'include', cache: 'no-store' })
  const json: unknown = await response.json().catch(() => undefined)
  if (response.ok) return json
  const error = z.object({ error: z.object({ message: z.string() }) }).safeParse(json)
  throw new AuthApiError(response.status, error.success && [400,403,404,409,413].includes(response.status)
    ? error.data.error.message : 'The content request could not be completed.')
}

function decode<T>(schema: z.ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw new AuthApiError(502, 'The content service returned an invalid response.')
  return parsed.data
}

const detailEnvelope = (kind: ContentKind) => z.object({ success: z.literal(true), data: detailSchemas[kind] })
export async function listContent(kind: ContentKind, query: URLSearchParams, signal: AbortSignal) {
  return decode(listSchema, await request(kind, '?' + query, { signal }))
}
export async function getContent(kind: ContentKind, id: string, preview: boolean, signal: AbortSignal) {
  return decode(detailEnvelope(kind), await request(kind, '/' + encodeURIComponent(id) + (preview ? '/preview' : ''), { signal })).data
}
export async function writeContent(kind: ContentKind, path: string, method: 'POST' | 'PATCH', body: object) {
  const { token } = await getCsrfToken()
  return decode(detailEnvelope(kind), await request(kind, path, {
    method, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify(body),
  })).data
}
