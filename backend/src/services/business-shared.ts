import type { Prisma, PrismaClient } from '../generated/prisma/client.ts'
import { env } from '../config/env.ts'
import { TourError } from './admin-tour.service.ts'

export const businessAuditLabels = {
  CRM_CUSTOMER_CREATED: 'Customer created', CRM_CUSTOMER_UPDATED: 'Customer updated', CRM_CUSTOMER_LIFECYCLE: 'Customer lifecycle changed',
  CRM_INQUIRY_CREATED: 'Inquiry created', CRM_INQUIRY_UPDATED: 'Inquiry updated', CRM_INQUIRY_ASSIGNED: 'Inquiry assignment changed',
  CRM_INQUIRY_STATUS: 'Inquiry status changed', CRM_COMMUNICATION_RECORDED: 'Communication recorded',
  CRM_FOLLOWUP_CREATED: 'Follow-up created', CRM_FOLLOWUP_UPDATED: 'Follow-up updated', CRM_FOLLOWUP_STATUS: 'Follow-up status changed',
  SUPPLIER_CREATED: 'Supplier created', SUPPLIER_UPDATED: 'Supplier updated', SUPPLIER_LIFECYCLE: 'Supplier lifecycle changed',
  SUPPLIER_CONTACT_SAVED: 'Supplier contact saved', SUPPLIER_SERVICE_SAVED: 'Supplier service saved',
  SUPPLIER_RATE_RECORDED: 'Supplier rate recorded', SUPPLIER_RATE_CHANGED: 'Supplier rate lifecycle changed',
  SUPPLIER_AVAILABILITY_RECORDED: 'Supplier availability recorded', SUPPLIER_VERIFICATION_RECORDED: 'Supplier verification recorded',
  SUPPLIER_EVALUATED: 'Supplier evaluated',
} as const

export type BusinessActor = { id: string; role: 'OWNER' | 'ADMIN' | 'EDITOR' }
type AuditAction = keyof typeof businessAuditLabels
type BusinessEntity = 'Customer' | 'Inquiry' | 'FollowUpTask' | 'Supplier'

export const notFound = () => new TourError(404, 'BUSINESS_RECORD_NOT_FOUND', 'The business record could not be found.')
export const conflict = (message: string) => new TourError(409, 'BUSINESS_CONFLICT', message)
export const badInput = (message: string) => new TourError(400, 'BUSINESS_VALIDATION', message)

export function nextVersion(row: { updatedAt: Date }, version: string) {
  if (row.updatedAt.toISOString() !== version) throw conflict('This record changed. Refresh the record and try again.')
  return new Date(Math.max(Date.now(), row.updatedAt.getTime() + 1))
}

export function audit(tx: Prisma.TransactionClient, actor: BusinessActor, action: AuditAction, entityType: BusinessEntity, entityId: string) {
  return tx.auditLog.create({ data: { actorId: actor.id, action, entityType, entityId }, select: { id: true } })
}

export async function businessWrite<T>(db: PrismaClient, perform: (tx: Prisma.TransactionClient) => Promise<T>) {
  if (!env.PRELAUNCH_MODE || env.NODE_ENV === 'production') throw new TourError(403, 'BUSINESS_WRITE_DISABLED', 'Business changes are available only in isolated synthetic testing.')
  try {
    return await db.$transaction(async tx => {
      const [target] = await tx.$queryRaw<{ database: string; schema: string; loopback: boolean }[]>`
        SELECT current_database() AS database, current_schema() AS schema,
          (inet_server_addr() <<= inet '127.0.0.0/8' OR inet_server_addr() = inet '::1') AS loopback
      `
      const expected = env.NODE_ENV === 'test'
        ? (process.env.CONFIRM_DISPOSABLE === 'ceynature_disposable_v1' ? 'ceynature_disposable_v1' : null)
        : 'ceynature_auth_test_phase04b'
      if (!target?.loopback || target.schema !== 'public' || target.database !== expected) {
        throw new TourError(403, 'BUSINESS_WRITE_DISABLED', 'Business changes are available only in isolated synthetic testing.')
      }
      return perform(tx)
    }, { isolationLevel: 'Serializable' })
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? error.code : undefined
    if (code === 'P2034' || code === 'P2002') throw conflict('Another change conflicts with this request. Refresh and try again.')
    if (code === 'P2003') throw conflict('A related record is unavailable.')
    throw error
  }
}

export async function eligibleAssignee(tx: Prisma.TransactionClient, id?: string | null) {
  if (!id) return
  const user = await tx.user.findFirst({ where: { id, role: { in: ['OWNER', 'ADMIN'] }, status: 'ACTIVE', activation: null }, select: { id: true } })
  if (!user) throw badInput('Choose an active OWNER or ADMIN.')
}

const businessDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' })
export function businessDate(now = new Date()) {
  const values = Object.fromEntries(businessDay.formatToParts(now).map(({type, value}) => [type, value]))
  return values.year + '-' + values.month + '-' + values.day
}
export function businessDayRange(now = new Date()) {
  const start = new Date(businessDate(now) + 'T00:00:00+05:30')
  return { start, end: new Date(start.getTime() + 86_400_000) }
}
