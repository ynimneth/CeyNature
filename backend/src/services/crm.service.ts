import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import { TourError } from './admin-tour.service.ts'
import { Prisma, type PrismaClient } from '../generated/prisma/client.ts'
import type * as input from '../validators/business.validators.ts'
import { customerSummary, inquirySummary, pageOf, paging, searchContains, taskSummary } from '../repositories/business.repository.ts'
import { audit, badInput, businessDayRange, businessWrite, conflict, eligibleAssignee, nextVersion, notFound, type BusinessActor } from './business-shared.ts'

type Actor = BusinessActor
type Tx = Prisma.TransactionClient
const customerDetail = {
  ...customerSummary, email: true, phone: true, preferredLanguage: true, preferredChannel: true, travelStyle: true,
  accommodationPreference: true, interests: true, internalNotes: true,
} as const
const inquiryDetail = {
  ...inquirySummary, adults: true, children: true, travellers: true, flexibleDates: true, preferredDuration: true,
  travelStyle: true, travelInterests: true, accommodationPreferences: true, transportPreference: true, tourId: true,
  budgetMin: true, budgetMax: true, currency: true, internalNotes: true,
  destinations: { select: { destinationId: true, destination: { select: { name: true } } } },
  experiences: { select: { experienceId: true, experience: { select: { title: true } } } },
} as const
const taskDetail = { ...taskSummary, description: true, completedAt: true, completedById: true } as const
const communicationSelect = {
  id: true, customerId: true, inquiryId: true, channel: true, direction: true, occurredAt: true, subject: true,
  summary: true, correctionOfId: true, recordedBy: { select: { name: true } }, createdAt: true,
} as const

export const inquiryTransitions = {
  NEW: ['CONTACTED', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED'],
  CONTACTED: ['REQUIREMENTS_GATHERING', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED'],
  REQUIREMENTS_GATHERING: ['CONTACTED', 'AVAILABILITY_CHECK', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED'],
  AVAILABILITY_CHECK: ['REQUIREMENTS_GATHERING', 'READY_FOR_QUOTATION', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED'],
  READY_FOR_QUOTATION: ['AVAILABILITY_CHECK', 'REQUIREMENTS_GATHERING', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED'],
  ON_HOLD: ['REQUIREMENTS_GATHERING', 'CLOSED_LOST', 'CANCELLED'],
  CLOSED_LOST: ['REQUIREMENTS_GATHERING'], CANCELLED: ['REQUIREMENTS_GATHERING'],
} as const
function operational(status: string): status is keyof typeof inquiryTransitions {
  return Object.hasOwn(inquiryTransitions, status)
}
const terminal = new Set(['CLOSED_LOST', 'CANCELLED'])
const activityRequired = new Set(['ON_HOLD', 'CLOSED_LOST', 'CANCELLED'])

async function checkCustomer(tx: Tx, id?: string | null, active = false) {
  if (!id) throw conflict('The inquiry needs a customer before this change.')
  const customer = await tx.customer.findUnique({ where: { id }, select: { crmStatus: true, updatedAt: true } })
  if (!customer) throw notFound()
  if (active && customer.crmStatus !== 'ACTIVE') throw conflict('Select an active customer.')
  return customer
}
async function checkInquiryLink(tx: Tx, customerId: string, inquiryId?: string | null) {
  if (!inquiryId) return
  const inquiry = await tx.inquiry.findUnique({ where: { id: inquiryId }, select: { customerId: true } })
  if (inquiry?.customerId !== customerId) throw badInput('The inquiry must belong to the selected customer.')
}
async function duplicates(tx: Tx, value: { email?: string | null; phone?: string | null }, skip?: string) {
  const options: Prisma.CustomerWhereInput[] = []
  if (value.email) options.push({ email: { equals: value.email, mode: 'insensitive' } })
  if (value.phone) options.push({ phone: value.phone })
  return Boolean(options.length && await tx.customer.findFirst({ where: { id: skip ? { not: skip } : undefined, OR: options }, select: { id: true } }))
}
type InquiryFields = Omit<z.infer<typeof input.editInquiry>, 'version'>
async function inquiryValues(tx: Tx, value: InquiryFields) {
  const { destinationIds, experienceIds, ...fields } = value
  if (fields.budgetMin != null && fields.budgetMax != null && new Prisma.Decimal(fields.budgetMin).gt(fields.budgetMax)) {
    throw badInput('Maximum budget must be at least the minimum budget.')
  }
  const destinations = await tx.destination.count({ where: { id: { in: destinationIds }, publicationStatus: { not: 'ARCHIVED' } } })
  const experiences = await tx.experience.count({ where: { id: { in: experienceIds }, publicationStatus: { not: 'ARCHIVED' } } })
  const tour = fields.tourId ? await tx.tour.findFirst({ where: { id: fields.tourId, publicationStatus: { not: 'ARCHIVED' } }, select: { id: true } }) : null
  if (destinations !== destinationIds.length || experiences !== experienceIds.length || (fields.tourId && !tour)) {
    throw badInput('Choose available tour, destination and experience records.')
  }
  return { data: { ...fields, travellers: fields.adults + fields.children }, destinationIds, experienceIds }
}
async function existingInquiry(tx: Tx, id: string) {
  const row = await tx.inquiry.findUnique({ where: { id }, select: { status: true, updatedAt: true, customerId: true } })
  if (!row) throw notFound()
  if (!operational(row.status)) throw conflict('This legacy inquiry is read-only.')
  return row
}
async function taskForChange(tx: Tx, id: string) {
  const row = await tx.followUpTask.findUnique({ where: { id }, select: { status: true, customerId: true, updatedAt: true } })
  if (!row) throw notFound()
  if (row.status === 'COMPLETED' || row.status === 'CANCELLED') throw conflict('This follow-up is closed.')
  return row
}

export function createCrmService(getDb: () => PrismaClient) {
  return {
    customers(q: z.infer<typeof input.customersQuery>) {
      const db = getDb()
      const contains = searchContains(q.search)
      const where: Prisma.CustomerWhereInput = {
        crmStatus: q.status, ...(q.search ? { OR: [{ firstName: contains }, { lastName: contains }, { email: contains }, { phone: contains }] } : {}),
      }
      return pageOf(db, db.customer.findMany({ where, select: customerSummary, ...paging(q, 'updatedAt') }), db.customer.count({ where }))
    },
    async customer(id: string) {
      const row = await getDb().customer.findUnique({ where: { id }, select: customerDetail })
      if (!row) throw notFound()
      return row
    },
    createCustomer(value: z.infer<typeof input.createCustomer>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const duplicateWarning = await duplicates(tx, value)
        const row = await tx.customer.create({ data: value, select: customerDetail })
        await audit(tx, actor, 'CRM_CUSTOMER_CREATED', 'Customer', row.id)
        return { ...row, duplicateWarning }
      })
    },
    editCustomer(id: string, value: z.infer<typeof input.editCustomer>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        const current = await checkCustomer(tx, id)
        if (current.crmStatus === 'ARCHIVED') throw conflict('Restore this customer before editing.')
        const duplicateWarning = await duplicates(tx, fields, id)
        const row = await tx.customer.update({ where: { id }, data: { ...fields, updatedAt: nextVersion(current, version) }, select: customerDetail })
        await audit(tx, actor, 'CRM_CUSTOMER_UPDATED', 'Customer', id)
        return { ...row, duplicateWarning }
      })
    },
    customerLifecycle(id: string, version: string, archive: boolean, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const current = await checkCustomer(tx, id)
        if ((current.crmStatus === 'ARCHIVED') === archive) throw conflict('This customer already has that lifecycle state.')
        const row = await tx.customer.update({ where: { id }, data: { crmStatus: archive ? 'ARCHIVED' : 'ACTIVE', updatedAt: nextVersion(current, version) }, select: customerDetail })
        await audit(tx, actor, 'CRM_CUSTOMER_LIFECYCLE', 'Customer', id)
        return row
      })
    },
    inquiries(q: z.infer<typeof input.inquiriesQuery>) {
      const db = getDb()
      const contains = searchContains(q.search)
      const where: Prisma.InquiryWhereInput = {
        customerId: q.customerId, status: q.status, source: q.source, assignedToId: q.assignee, priority: q.priority,
        ...((q.from || q.to) ? { receivedAt: { gte: q.from ? businessDayRange(new Date(q.from.toISOString().slice(0, 10) + 'T12:00:00Z')).start : undefined,
          lt: q.to ? businessDayRange(new Date(q.to.toISOString().slice(0, 10) + 'T12:00:00Z')).end : undefined } } : {}),
        ...(q.search ? { OR: [{ reference: contains }, { customer: { firstName: contains } }, { customer: { lastName: contains } }] } : {}),
      }
      return pageOf(db, db.inquiry.findMany({ where, select: inquirySummary, ...paging(q) }), db.inquiry.count({ where }))
    },
    async inquiry(id: string, actor: Actor) {
      const row = await getDb().inquiry.findUnique({ where: { id }, select: inquiryDetail })
      if (!row) throw notFound()
      const next = operational(row.status) && (!terminal.has(row.status) || actor.role === 'OWNER') ? inquiryTransitions[row.status] : []
      return { ...row, allowedTransitions: next }
    },
    createInquiry(value: z.infer<typeof input.createInquiry>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { customerId, assignedToId, ...fields } = value
        await checkCustomer(tx, customerId, true)
        await eligibleAssignee(tx, assignedToId)
        const { data, destinationIds, experienceIds } = await inquiryValues(tx, fields)
        const row = await tx.inquiry.create({ data: {
          ...data, customerId, assignedToId, reference: 'CT-INQ-' + randomUUID().toUpperCase(),
          destinations: { create: destinationIds.map(destinationId => ({ destinationId })) },
          experiences: { create: experienceIds.map(experienceId => ({ experienceId })) },
        }, select: inquiryDetail })
        await audit(tx, actor, 'CRM_INQUIRY_CREATED', 'Inquiry', row.id)
        return row
      })
    },
    editInquiry(id: string, value: z.infer<typeof input.editInquiry>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        const current = await existingInquiry(tx, id)
        await checkCustomer(tx, current.customerId, true)
        if (terminal.has(current.status)) throw conflict('Reopen this inquiry before editing.')
        const updatedAt = nextVersion(current, version)
        const { data, destinationIds, experienceIds } = await inquiryValues(tx, fields)
        await tx.inquiryDestination.deleteMany({ where: { inquiryId: id, destinationId: { notIn: destinationIds } } })
        await tx.inquiryExperience.deleteMany({ where: { inquiryId: id, experienceId: { notIn: experienceIds } } })
        await tx.inquiryDestination.createMany({ data: destinationIds.map(destinationId => ({ inquiryId: id, destinationId })), skipDuplicates: true })
        await tx.inquiryExperience.createMany({ data: experienceIds.map(experienceId => ({ inquiryId: id, experienceId })), skipDuplicates: true })
        const row = await tx.inquiry.update({ where: { id }, data: { ...data, updatedAt }, select: inquiryDetail })
        await audit(tx, actor, 'CRM_INQUIRY_UPDATED', 'Inquiry', id)
        return row
      })
    },
    assign(id: string, value: z.infer<typeof input.assignInquiry>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const current = await existingInquiry(tx, id)
        await checkCustomer(tx, current.customerId, true)
        if (terminal.has(current.status)) throw conflict('Reopen this inquiry before assigning it.')
        await eligibleAssignee(tx, value.assignedToId)
        const data = await tx.inquiry.update({ where: { id }, data: { assignedToId: value.assignedToId, updatedAt: nextVersion(current, value.version) }, select: inquirySummary })
        await audit(tx, actor, 'CRM_INQUIRY_ASSIGNED', 'Inquiry', id)
        return data
      })
    },
    transition(id: string, value: z.infer<typeof input.changeInquiry>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const current = await existingInquiry(tx, id)
        const from = current.status
        const allowed: readonly string[] = operational(from) ? inquiryTransitions[from] : []
        if (!allowed.includes(value.status)) throw conflict('This inquiry transition is unavailable.')
        const reopening = terminal.has(from)
        if (reopening && actor.role !== 'OWNER') throw new TourError(403, 'FORBIDDEN', 'Only OWNER can reopen a closed inquiry.')
        if ((reopening || activityRequired.has(value.status)) && !value.reason) throw badInput('Record a reason for this transition.')
        await checkCustomer(tx, current.customerId, !terminal.has(value.status))
        const row = await tx.inquiry.update({ where: { id }, data: { status: value.status, updatedAt: nextVersion(current, value.version) }, select: inquirySummary })
        await tx.inquiryStatusHistory.create({ data: { inquiryId: id, actorId: actor.id, fromStatus: from, toStatus: value.status, reason: value.reason } })
        await audit(tx, actor, 'CRM_INQUIRY_STATUS', 'Inquiry', id)
        return row
      })
    },
    inquiryHistory(id: string, q: z.infer<typeof input.historyQuery>) {
      const db = getDb()
      const where = { inquiryId: id }
      return pageOf(db, db.inquiryStatusHistory.findMany({ where, ...paging(q),
        select: { id: true, fromStatus: true, toStatus: true, reason: true, createdAt: true, actor: { select: { name: true } } } }),
      db.inquiryStatusHistory.count({ where }))
    },
    communications(id: string, q: z.infer<typeof input.communicationQuery>) {
      const db = getDb()
      const where = { customerId: id, inquiryId: q.inquiryId }
      return pageOf(db, db.customerCommunication.findMany({ where, select: communicationSelect, ...paging(q, 'occurredAt') }), db.customerCommunication.count({ where }))
    },
    recordCommunication(id: string, value: z.infer<typeof input.communication>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await checkCustomer(tx, id, true)
        await checkInquiryLink(tx, id, value.inquiryId)
        if (value.correctionOfId) {
          const original = await tx.customerCommunication.findUnique({ where: { id: value.correctionOfId }, select: { customerId: true, inquiryId: true } })
          if (original?.customerId !== id || original.inquiryId !== (value.inquiryId ?? null)) throw badInput('Choose an entry for the same customer and inquiry.')
        }
        const row = await tx.customerCommunication.create({ data: { ...value, customerId: id, recordedById: actor.id }, select: communicationSelect })
        await audit(tx, actor, 'CRM_COMMUNICATION_RECORDED', 'Customer', id)
        return row
      })
    },
    tasks(q: z.infer<typeof input.followUpsQuery>, actor: Actor) {
      const db = getDb()
      const now = new Date()
      const { start, end } = businessDayRange(now)
      const where: Prisma.FollowUpTaskWhereInput = {
        customerId: q.customerId, inquiryId: q.inquiryId, assignedToId: q.mine ? actor.id : undefined, status: q.status,
        AND: q.queue ? [{ status: { in: ['PENDING', 'IN_PROGRESS'] } }, { dueAt: q.queue === 'today' ? { gte: start, lt: end } : q.queue === 'overdue' ? { lt: now } : { gte: now } }] : undefined,
        ...(q.search ? { title: searchContains(q.search) } : {}),
      }
      return pageOf(db, db.followUpTask.findMany({ where, select: taskSummary, ...paging(q, 'dueAt') }), db.followUpTask.count({ where }))
    },
    async task(id: string) {
      const row = await getDb().followUpTask.findUnique({ where: { id }, select: taskDetail })
      if (!row) throw notFound()
      return row
    },
    createTask(value: z.infer<typeof input.createFollowUp>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await checkCustomer(tx, value.customerId, true)
        await checkInquiryLink(tx, value.customerId, value.inquiryId)
        await eligibleAssignee(tx, value.assignedToId)
        const row = await tx.followUpTask.create({ data: value, select: taskDetail })
        await audit(tx, actor, 'CRM_FOLLOWUP_CREATED', 'FollowUpTask', row.id)
        return row
      })
    },
    editTask(id: string, value: z.infer<typeof input.editFollowUp>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        const current = await taskForChange(tx, id)
        await checkCustomer(tx, current.customerId, true)
        await eligibleAssignee(tx, value.assignedToId)
        const row = await tx.followUpTask.update({ where: { id }, data: { ...fields, updatedAt: nextVersion(current, version) }, select: taskDetail })
        await audit(tx, actor, 'CRM_FOLLOWUP_UPDATED', 'FollowUpTask', id)
        return row
      })
    },
    changeTask(id: string, value: z.infer<typeof input.changeFollowUp>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const current = await taskForChange(tx, id)
        if (current.status === value.status) throw conflict('The follow-up already has that state.')
        await checkCustomer(tx, current.customerId, value.status === 'PENDING' || value.status === 'IN_PROGRESS')
        const completed = value.status === 'COMPLETED'
        const row = await tx.followUpTask.update({ where: { id }, data: { status: value.status, updatedAt: nextVersion(current, value.version),
          completedAt: completed ? new Date() : null, completedById: completed ? actor.id : null }, select: taskDetail })
        await audit(tx, actor, 'CRM_FOLLOWUP_STATUS', 'FollowUpTask', id)
        return row
      })
    },
  }
}
