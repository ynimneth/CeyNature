import { env } from '../config/env.ts'
import type { PublicationStatus } from '../generated/prisma/enums.ts'
import { hasPermission } from '../middleware/auth.middleware.ts'
import type { AuthUser } from '../repositories/auth.repository.ts'
import { activityActions, type ActivityAction, type DashboardRepository } from '../repositories/dashboard.repository.ts'

export type ContentCounts = { total: number; draft: number; published: number; archived: number }
const statusKeys = { DRAFT: 'draft', PUBLISHED: 'published', ARCHIVED: 'archived' } as const
const activityLabels: Record<ActivityAction, string> = {
  OWNER_BOOTSTRAPPED: 'Owner account initialized',
  LOGIN_SUCCESS: 'Admin sign-in succeeded',
  LOGIN_FAILURE: 'Admin sign-in failed',
  LOGOUT: 'Admin signed out',
  SESSION_REVOKED: 'Session revoked',
  ACCESS_DENIED: 'Administrative access denied',
}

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
  const { tours, destinations, experiences, journalPosts, activity } = await repository.read(canViewAuditActivity)
  return {
    generatedAt: new Date().toISOString(),
    content: {
      tours: counts(tours), destinations: counts(destinations),
      experiences: counts(experiences), journalPosts: counts(journalPosts),
    },
    system: { database: 'connected' as const, prelaunch: env.PRELAUNCH_MODE },
    permissions: { canViewAuditActivity },
    ...(canViewAuditActivity && activity ? {
      recentActivity: activity.flatMap(event => {
        const action = activityActions.find(value => value === event.action)
        return action ? [{ label: activityLabels[action], timestamp: event.createdAt.toISOString() }] : []
      }),
    } : {}),
  }
}

export type DashboardResponse = Awaited<ReturnType<typeof getDashboard>>
