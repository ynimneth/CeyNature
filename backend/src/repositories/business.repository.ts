import type { Prisma, PrismaClient } from '../generated/prisma/client.ts'

export type PageQuery = { page: number; limit: number; sort: 'newest' | 'oldest' }

export const summaryFields = { id: true, updatedAt: true, createdAt: true } as const
export const customerSummary = { ...summaryFields, firstName: true, lastName: true, country: true, crmStatus: true } as const
export const inquirySummary = {
  ...summaryFields, reference: true, status: true, source: true, assignedToId: true, customerId: true,
  priority: true, receivedAt: true, arrivalDate: true, departureDate: true,
  customer: { select: { firstName: true, lastName: true } },
  assignedTo: { select: { name: true } },
} as const
export const supplierSummary = {
  ...summaryFields, businessName: true, category: true, district: true, location: true, lifecycle: true, verificationStatus: true,
  _count: { select: { services: { where: { active: true } } } },
  verifications: { where: { decision: { in: ['VERIFIED', 'REJECTED'] } }, orderBy: [{ reviewedAt: 'desc' }, { id: 'desc' }], take: 1,
    select: { decision: true, expiresOn: true, reviewedAt: true, registrationAssessment: true, insuranceAssessment: true, safetyAssessment: true } },
} satisfies Prisma.SupplierSelect
export const taskSummary = {
  ...summaryFields, title: true, status: true, priority: true, dueAt: true, customerId: true, assignedToId: true, inquiryId: true,
  customer: { select: { firstName: true, lastName: true } }, assignedTo: { select: { name: true } },
} as const

export function paging(q: PageQuery, field = 'createdAt') {
  const direction = q.sort === 'oldest' ? 'asc' : 'desc'
  return { skip: (q.page - 1) * q.limit, take: q.limit, orderBy: [{ [field]: direction }, { id: 'asc' as const }] }
}

export async function pageOf<T>(db: PrismaClient, rows: Prisma.PrismaPromise<T[]>, count: Prisma.PrismaPromise<number>) {
  const [data, total] = await db.$transaction([rows, count], { isolationLevel: 'RepeatableRead' })
  return { data, total }
}

export function searchContains(query: string) {
  return { contains: query.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const }
}
