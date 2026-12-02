import { env } from '../config/env.ts'
import type { PublicationStatus } from '../generated/prisma/enums.ts'
import { hasPermission } from '../middleware/auth.middleware.ts'
import type { AuthUser } from '../repositories/auth.repository.ts'
import { type ActivityAction, type DashboardRepository } from '../repositories/dashboard.repository.ts'
import { tourActivityLabels } from './admin-tour.service.ts'
import { contentActivityLabels } from './admin-content.service.ts'
import { phase04fActivityLabels } from './phase04f-audit.ts'

export type ContentCounts = { total: number; draft: number; published: number; archived: number }
const statusKeys = { DRAFT: 'draft', PUBLISHED: 'published', ARCHIVED: 'archived' } as const
export const activityLabels = {
  OWNER_BOOTSTRAPPED: 'Owner account initialized',
  LOGIN_SUCCESS: 'Admin sign-in succeeded',
  LOGIN_FAILURE: 'Admin sign-in failed',
  LOGOUT: 'Admin signed out',
  SESSION_REVOKED: 'Session revoked',
  ACCESS_DENIED: 'Administrative access denied',
  ...tourActivityLabels,
  ...contentActivityLabels,
  ...phase04fActivityLabels,
} satisfies Record<ActivityAction, string>

function counts(rows: { publicationStatus: PublicationStatus; _count: { _all: number } }[]): ContentCounts {
  const result = { total: 0, draft: 0, published: 0, archived: 0 }
  for (const row of rows) {
    result[statusKeys[row.publicationStatus]] = row._count._all
    result.total += row._count._all
  }
  return result
}

export async function getDashboard(repository: DashboardRepository, role: AuthUser['role']) {
  const canViewAuditActivity = hasPermission('viewAuditActivity', role)
  const { tours, destinations, experiences, journalPosts, activity, activeMedia, archivedMedia, activeUsers, disabledUsers } = await repository.read(canViewAuditActivity)
  return {
    generatedAt: new Date().toISOString(),
    content: {
      tours: counts(tours), destinations: counts(destinations),
      experiences: counts(experiences), journalPosts: counts(journalPosts),
    },
    system: { database: 'connected' as const, prelaunch: env.PRELAUNCH_MODE },
    permissions: { canViewAuditActivity },
    media: { active: activeMedia, archived: archivedMedia },
    ...(canViewAuditActivity ? { users: { active: activeUsers, disabled: disabledUsers } } : {}),
    ...(canViewAuditActivity && activity ? {
      recentActivity: activity.flatMap(event => {
        return Object.hasOwn(activityLabels, event.action)
          ? [{ label: (activityLabels as Record<string, string>)[event.action], timestamp: event.createdAt.toISOString() }] : []
      }),
    } : {}),
  }
}

export type DashboardResponse = Awaited<ReturnType<typeof getDashboard>>
