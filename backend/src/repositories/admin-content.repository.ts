import { randomUUID } from 'node:crypto'
import { Prisma } from '../generated/prisma/client.ts'
import type { PublicationStatus } from '../generated/prisma/enums.ts'
import type { ContentKind, ContentListInput } from '../validators/admin-content.validators.ts'
import { getPrismaClient } from '../services/prisma.ts'

export const contentModels = {
  destinations: { table: 'Destination', label: 'name', category: 'region', summary: 'shortDescription', event: 'DESTINATION',
    fields: ['name','region','shortDescription','detailedDescription','travelSeason','attractions','imageReferences'] },
  experiences: { table: 'Experience', label: 'title', category: 'category', summary: 'shortDescription', event: 'EXPERIENCE',
    fields: ['title','category','shortDescription','detailedDescription','imageReferences'] },
  journal: { table: 'BlogPost', label: 'title', category: 'category', summary: 'excerpt', event: 'JOURNAL',
    fields: ['title','category','excerpt','content','seoTitle','seoDescription','coverImage','publishedAt'] },
} as const
type Scalar = string | string[] | null
export type ContentRow = { id: string; slug: string; publicationStatus: PublicationStatus; updatedAt: Date }
const column = (value: string) => Prisma.raw('"' + value + '"')
// Both table and column identifiers are derived exclusively from contentModels or fixed literals.
export function createContentRepository(kind: ContentKind, client = getPrismaClient) {
  const config = contentModels[kind]
  const table = column(config.table)
  const label = column(config.label)
  const category = column(config.category)
  const summary = column(config.summary)
  const detailFields = Prisma.join(['id','slug','publicationStatus','createdAt','updatedAt','coverMediaId',...config.fields].map(column))
  const id = Prisma.sql`id`
  const fieldValue = (value: Scalar) => Array.isArray(value)
    ? Prisma.sql`ARRAY[${value.length ? Prisma.join(value) : Prisma.empty}]::text[]`
    : Prisma.sql`${value}`
  return {
    transaction: <T>(callback: (tx: Prisma.TransactionClient) => Promise<T>) => client().$transaction(callback),
    async list(query: ContentListInput) {
      const and = [Prisma.sql`TRUE`]
      if (query.status) and.push(Prisma.sql`"publicationStatus" = ${query.status}::"PublicationStatus"`)
      if (query.category) and.push(Prisma.sql`lower(${category}) = lower(${query.category})`)
      if (query.search) {
        const term = '%' + query.search + '%'
        and.push(Prisma.sql`(${label} ILIKE ${term} OR slug ILIKE ${term} OR ${summary} ILIKE ${term} OR ${category} ILIKE ${term})`)
      }
      const where = Prisma.join(and, ' AND ')
      const order = query.sort === 'title' ? Prisma.sql`${label} ASC` : Prisma.sql`"updatedAt" DESC`
      const references = kind === 'destinations'
        ? Prisma.sql`, (SELECT count(*)::integer FROM "ItineraryDay" i WHERE i."destinationId" = t.id) AS "itineraryCount"`
        : Prisma.empty
      return client().$transaction(async tx => {
        const [count] = await tx.$queryRaw<{ count: number }[]>`SELECT count(*)::integer AS count FROM ${table} WHERE ${where}`
        const data = await tx.$queryRaw<ContentRow[]>`
          SELECT id, slug, "publicationStatus", "updatedAt", ${label} AS label, ${category} AS category ${references}
          FROM ${table} t WHERE ${where} ORDER BY ${order}, id ASC
          LIMIT ${query.limit} OFFSET ${(query.page - 1) * query.limit}
        `
        return { data, total: count.count }
      }, { isolationLevel: 'RepeatableRead' })
    },
    async detail(recordId: string, tx: Prisma.TransactionClient = client()) {
      const references = kind === 'destinations'
        ? Prisma.sql`, (SELECT count(*)::integer FROM "ItineraryDay" i WHERE i."destinationId" = t.id) AS "itineraryCount"`
        : Prisma.empty
      const [record] = await tx.$queryRaw<ContentRow[]>`SELECT ${detailFields} ${references} FROM ${table} t WHERE id = ${recordId}`
      return record
    },
    async create(tx: Prisma.TransactionClient, input: Record<string, Scalar>) {
      const recordId = randomUUID()
      const fields = ['slug', ...config.fields].filter(key => Object.hasOwn(input, key))
      const images = kind === 'journal' ? Prisma.empty : Prisma.sql`, "imageReferences"`
      const emptyImages = kind === 'journal' ? Prisma.empty : Prisma.sql`, ARRAY[]::text[]`
      const inserted = await tx.$executeRaw`INSERT INTO ${table} (${id}, "updatedAt", ${Prisma.join(fields.map(column))}${images})
        VALUES (${recordId}, ${new Date()}, ${Prisma.join(fields.map(key => fieldValue(input[key])))}${emptyImages})
        ON CONFLICT (slug) DO NOTHING`
      return inserted ? recordId : null
    },
    async claim(tx: Prisma.TransactionClient, record: ContentRow, changes: Record<string, Scalar>, status?: PublicationStatus) {
      const fields = config.fields.filter(key => Object.hasOwn(changes, key))
      const assignments = fields.map(key => Prisma.sql`${column(key)} = ${fieldValue(changes[key])}`)
      if (status) assignments.push(Prisma.sql`"publicationStatus" = ${status}::"PublicationStatus"`)
      assignments.push(Prisma.sql`"updatedAt" = ${new Date(Math.max(Date.now(), record.updatedAt.getTime() + 1))}`)
      return tx.$executeRaw`UPDATE ${table} SET ${Prisma.join(assignments)}
        WHERE id = ${record.id} AND "updatedAt" = ${record.updatedAt}
          AND "publicationStatus" = ${record.publicationStatus}::"PublicationStatus"`
    },
  }
}
export type ContentRepository = ReturnType<typeof createContentRepository>
