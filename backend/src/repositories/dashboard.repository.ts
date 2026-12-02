import { getPrismaClient } from '../services/prisma.ts'
import type { PrismaClient } from '../generated/prisma/client.ts'

export const activityActions = [
  'OWNER_BOOTSTRAPPED', 'LOGIN_SUCCESS', 'LOGIN_FAILURE', 'LOGOUT', 'SESSION_REVOKED', 'ACCESS_DENIED',
] as const
export type ActivityAction = typeof activityActions[number]

export function createDashboardRepository(client: () => PrismaClient = getPrismaClient) {
  return {
    async read(includeActivity: boolean) {
      return client().$transaction(async db => {
        const [tours, destinations, experiences, journalPosts, activity] = await Promise.all([
          db.tour.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          db.destination.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          db.experience.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          db.blogPost.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          includeActivity ? db.auditLog.findMany({
            where: { action: { in: [...activityActions] } },
            select: { action: true, createdAt: true },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 10,
          }) : Promise.resolve(undefined),
        ])
        return { tours, destinations, experiences, journalPosts, activity }
      }, { isolationLevel: 'RepeatableRead' })
    },
  }
}

export type DashboardRepository = ReturnType<typeof createDashboardRepository>
