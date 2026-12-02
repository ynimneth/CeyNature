import { z } from 'zod'
import { adminApiBase, AuthApiError } from './auth-api'

const count = z.number().int().nonnegative()
const breakdown = z.object({ total: count, draft: count, published: count, archived: count })
  .refine(value => value.total === value.draft + value.published + value.archived)
const dashboardSchema = z.object({
  generatedAt: z.iso.datetime(),
  content: z.object({ tours: breakdown, destinations: breakdown, experiences: breakdown, journalPosts: breakdown }),
  system: z.object({ database: z.literal('connected'), prelaunch: z.boolean() }),
  permissions: z.object({ canViewAuditActivity: z.boolean() }),
  media: z.object({active:count,archived:count}).optional(),
  users: z.object({active:count,disabled:count}).optional(),
  recentActivity: z.array(z.object({ label: z.string(), timestamp: z.iso.datetime() })).max(10).optional(),
}).refine(value => value.permissions.canViewAuditActivity === (value.recentActivity !== undefined))

export type Dashboard = z.infer<typeof dashboardSchema>
const responseSchema = z.object({ success: z.literal(true), data: dashboardSchema })

export async function fetchDashboard(signal: AbortSignal): Promise<Dashboard> {
  const response = await fetch(`${adminApiBase}/admin/dashboard`, {
    signal, credentials: 'include', cache: 'no-store', headers: { Accept: 'application/json' },
  })
  if (!response.ok) throw new AuthApiError(response.status, 'Dashboard request failed.')
  return responseSchema.parse(await response.json()).data
}
