import { getPrismaClient } from '../services/prisma.ts'
import type { PrismaClient } from '../generated/prisma/client.ts'
import { tourActivityLabels } from '../services/admin-tour.service.ts'
import { contentActivityLabels } from '../services/admin-content.service.ts'
import { phase04fActivityLabels } from '../services/phase04f-audit.ts'

export const activityActions = [
  'OWNER_BOOTSTRAPPED', 'LOGIN_SUCCESS', 'LOGIN_FAILURE', 'LOGOUT', 'SESSION_REVOKED', 'ACCESS_DENIED',
] as const
export type ActivityAction = typeof activityActions[number]
export const dashboardActions = [...activityActions, ...Object.keys(tourActivityLabels), ...Object.keys(contentActivityLabels), ...Object.keys(phase04fActivityLabels)]

export function createDashboardRepository(client: () => PrismaClient = getPrismaClient) {
  return {
    async read(includeActivity: boolean) {
      return client().$transaction(async db => {
        const [tours, destinations, experiences, journalPosts, activity, activeMedia, archivedMedia, activeUsers, disabledUsers] = await Promise.all([
          db.tour.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          db.destination.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          db.experience.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          db.blogPost.groupBy({ by: ['publicationStatus'], _count: { _all: true } }),
          includeActivity ? db.auditLog.findMany({
            where: { action: { in: dashboardActions } },
            select: { action: true, createdAt: true },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: 10,
          }) : Promise.resolve(undefined),
          db.mediaAsset.count({where:{archivedAt:null}}),
          db.mediaAsset.count({where:{archivedAt:{not:null}}}),
          includeActivity ? db.user.count({where:{status:'ACTIVE',activation:{is:null}}}) : Promise.resolve(undefined),
          includeActivity ? db.user.count({where:{status:'DISABLED'}}) : Promise.resolve(undefined),
        ])
        return { tours, destinations, experiences, journalPosts, activity, activeMedia, archivedMedia, activeUsers, disabledUsers }
      }, { isolationLevel: 'RepeatableRead' })
    },
  }
}

export type DashboardRepository = ReturnType<typeof createDashboardRepository>
