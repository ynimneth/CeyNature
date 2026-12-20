import { describe, expect, it, vi } from 'vitest'
import { Prisma } from './generated/prisma/client.ts'
import * as catalog from './repositories/public-content.repository.ts'

const fixture = vi.hoisted(() => ({
  query: vi.fn(),
  read: vi.fn(),
}))
vi.mock('./services/prisma.ts', () => ({
  getPrismaClient: () => ({
    $transaction: (run: (tx: unknown) => unknown) => {
      const reader = { findMany: fixture.read, findUnique: fixture.read }
      return run({ $queryRaw: fixture.query, tour: reader, destination: reader, experience: reader, blogPost: reader })
    },
  }),
}))

describe('anonymous catalog queries', () => {
  for (const [name, list, detail] of [
    ['tour', catalog.listTours, catalog.findTour],
    ['destination', catalog.listDestinations, catalog.findDestination],
    ['experience', catalog.listExperiences, catalog.findExperience],
    ['journal', catalog.listBlogPosts, catalog.findBlogPost],
  ] as const) {
    it(name + ' requires publication for counts, search, results and direct URLs', async () => {
      fixture.query.mockReset().mockResolvedValueOnce([{ total: 1n }])
        .mockResolvedValueOnce([{ id: 'visible' }]).mockResolvedValueOnce([{ id: 'visible' }])
        .mockResolvedValueOnce([])
      fixture.read.mockReset().mockResolvedValueOnce([]).mockResolvedValueOnce({ slug: 'visible' })
      await list({ page: 1, limit: 12, search: 'needle', destination: 'place' })
      expect(await detail('visible')).toEqual({ slug: 'visible' })
      expect(await detail('hidden')).toBeNull()
      expect(fixture.read).toHaveBeenCalledTimes(2)
      expect(fixture.query).toHaveBeenCalledTimes(4)
      for (const [strings, ...args] of fixture.query.mock.calls) {
        const sql = Prisma.sql(strings, ...args).text
        expect(sql).toContain(`t."publicationStatus" = 'PUBLISHED'`)
        expect(sql).not.toMatch(/DRAFT|ARCHIVED|AuditLog|needle/)
        if (name === 'tour') {
          expect(sql).toContain('NOT EXISTS')
          expect(sql).toContain(`dest."publicationStatus" IS DISTINCT FROM 'PUBLISHED'`)
        }
      }
      for (const [input] of fixture.read.mock.calls) {
        expect(JSON.stringify(input.select)).not.toMatch(/coverImage|galleryImages|imageReferences|storageKey/)
      }
    })
  }
})
