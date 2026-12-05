import type { z } from 'zod'
import { Prisma, type PrismaClient } from '../generated/prisma/client.ts'
import type * as input from '../validators/business.validators.ts'
import { pageOf, paging, searchContains, supplierSummary } from '../repositories/business.repository.ts'
import { audit, badInput, businessDate, businessWrite, conflict, nextVersion, notFound, type BusinessActor } from './business-shared.ts'

const supplierDetail = {
  ...supplierSummary, tradingName: true, serviceDescription: true, country: true, address: true, website: true,
  destinationId: true, destination: { select: { name: true } }, internalNotes: true,
} as const
const contactSelect = { id: true, updatedAt: true, createdAt: true, name: true, position: true, email: true, phone: true, channel: true, primary: true, active: true } as const
const serviceSelect = {
  id: true, updatedAt: true, createdAt: true, name: true, description: true, serviceArea: true, languages: true,
  capacity: true, occupancy: true, minimumAge: true, mealPlan: true, vehicleCategory: true, luggageCapacity: true,
  airConditioning: true, durationMinutes: true, noticeHours: true, safetyNotes: true, active: true,
} as const
const rateSelect = {
  id: true, updatedAt: true, createdAt: true, serviceId: true, previousRateId: true, name: true, rateType: true, currency: true,
  amount: true, unit: true, lifecycle: true, validFrom: true, validUntil: true, minimumQuantity: true, occupancy: true,
  taxTreatment: true, depositPercent: true, paymentTerms: true, cancellationTerms: true, inclusions: true, exclusions: true,
  sourceNotes: true, confirmedAt: true, service: { select: { name: true, active: true } },
} as const
const availabilitySelect = {
  id: true, createdAt: true, serviceId: true, startDate: true, endDate: true, status: true, quantity: true,
  source: true, checkedAt: true, notes: true, service: { select: { name: true } }, recordedBy: { select: { name: true } },
} as const
const verificationSelect = {
  id: true, reviewedAt: true, decision: true, evidenceSummary: true, registrationAssessment: true, insuranceAssessment: true,
  safetyAssessment: true, reason: true, expiresOn: true, reviewer: { select: { name: true } },
} as const
const evaluationSelect = {
  id: true, evaluatedAt: true, safetyLegal: true, quality: true, price: true, reliability: true, communication: true, notes: true,
  evaluator: { select: { name: true } },
} as const

type Tx = Prisma.TransactionClient
type Actor = BusinessActor
type Query = z.infer<typeof input.historyQuery>
type SupplierSummary = Prisma.SupplierGetPayload<{ select: typeof supplierSummary }>

function enoughEvidence(data: { registrationAssessment: string | null; insuranceAssessment: string | null; safetyAssessment: string | null }) {
  const allowed = (value: string | null) => value === 'SATISFIED' || value === 'NOT_APPLICABLE'
  return allowed(data.registrationAssessment) && allowed(data.insuranceAssessment) && data.safetyAssessment === 'SATISFIED'
}
export function planningEligibility(row: SupplierSummary, now = new Date()) {
  if (row.lifecycle !== 'ACTIVE') return row.lifecycle
  const review = row.verifications[0]
  if (row.verificationStatus !== 'VERIFIED' || review?.decision !== 'VERIFIED' || !enoughEvidence(review)) return 'REQUIRES_VERIFICATION'
  if (review.expiresOn && review.expiresOn.toISOString().slice(0, 10) < businessDate(now)) return 'VERIFICATION_EXPIRED'
  if (!row._count.services) return 'NOT_ELIGIBLE'
  return 'ELIGIBLE_FOR_PLANNING'
}

export function evaluationScore(row: {
  safetyLegal?: number | null; quality?: number | null; price?: number | null; reliability?: number | null; communication?: number | null
}) {
  const components = [row.safetyLegal, row.quality, row.price, row.reliability, row.communication]
  const weights = [30, 25, 20, 15, 10]
  if (components.some(score => score == null)) return null
  return components.reduce<number>((sum, score, index) => sum + score! * weights[index], 0) / 5
}

export function rateValidity(rate: { lifecycle: string; confirmedAt: Date | null; validFrom: Date; validUntil: Date | null }, now = new Date()) {
  if (rate.lifecycle === 'SUPERSEDED' || rate.lifecycle === 'ARCHIVED') return 'HISTORICAL'
  if (rate.lifecycle !== 'ACTIVE' || !rate.confirmedAt) return 'UNCONFIRMED'
  const today = businessDate(now)
  if (rate.validFrom.toISOString().slice(0, 10) > today) return 'FUTURE'
  if (rate.validUntil && rate.validUntil.toISOString().slice(0, 10) < today) return 'EXPIRED'
  return 'WITHIN_VALIDITY'
}

function supplierProjection<T extends SupplierSummary>(row: T) {
  const { verifications, _count, ...data } = row
  return { ...data, activeServices: _count.services, planningEligibility: planningEligibility(row), lastVerifiedAt: verifications[0]?.reviewedAt ?? null }
}

async function supplierForChange(tx: Tx, id: string, active = true) {
  await tx.$queryRaw`SELECT id FROM "Supplier" WHERE id = ${id} FOR UPDATE`
  const row = await tx.supplier.findUnique({ where: { id }, select: {
    updatedAt: true, lifecycle: true, category: true, country: true, district: true, location: true, destinationId: true,
  } })
  if (!row) throw notFound()
  if (active && row.lifecycle !== 'ACTIVE') throw conflict('Restore the supplier before making this change.')
  return row
}
async function destination(tx: Tx, id?: string | null) {
  if (!id) return
  const value = await tx.destination.findFirst({ where: { id, publicationStatus: { not: 'ARCHIVED' } }, select: { id: true } })
  if (!value) throw badInput('Choose an available destination.')
}
async function childService(tx: Tx, supplierId: string, serviceId?: string | null) {
  if (!serviceId) return
  if (!await tx.supplierService.findFirst({ where: { supplierId, id: serviceId, active: true }, select: { id: true } })) {
    throw badInput('Choose an active service for this supplier.')
  }
}
function checkPercent(value?: string | null) {
  if (value != null && new Prisma.Decimal(value).gt(100)) throw badInput('Deposit percentage cannot exceed 100.')
}
const withSupplier = (supplierId: string) => ({ supplierId })

export function createSupplierBusinessService(getDb: () => PrismaClient) {
  return {
    async list(q: z.infer<typeof input.suppliersQuery>) {
      const db = getDb()
      const contains = searchContains(q.search)
      const where: Prisma.SupplierWhereInput = {
        category: q.category, lifecycle: q.status, verificationStatus: q.verification,
        destinationId: q.destinationId,
        services: q.service || q.language ? { some: { active: true, name: q.service ? searchContains(q.service) : undefined,
          languages: q.language ? { has: q.language } : undefined } } : undefined,
        rates: q.rateCurrency || q.rateDay ? { some: { currency: q.rateCurrency, lifecycle: 'ACTIVE',
          ...(q.rateDay ? { validFrom: { lte: q.rateDay }, OR: [{ validUntil: null }, { validUntil: { gte: q.rateDay } }] } : {}) } } : undefined,
        availability: q.observedAvailability ? { some: { status: q.observedAvailability } } : undefined,
        ...(q.search ? { OR: [{ businessName: contains }, { tradingName: contains }, { location: contains }, { district: contains }] } : {}),
      }
      const { data, total } = await pageOf(db, db.supplier.findMany({ where, select: supplierSummary, ...paging(q, 'updatedAt') }), db.supplier.count({ where }))
      return { data: data.map(supplierProjection), total }
    },
    async detail(id: string) {
      const row = await getDb().supplier.findUnique({ where: { id }, select: supplierDetail })
      if (!row) throw notFound()
      return supplierProjection(row)
    },
    create(value: z.infer<typeof input.createSupplier>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await destination(tx, value.destinationId)
        const row = await tx.supplier.create({ data: value, select: supplierDetail })
        await audit(tx, actor, 'SUPPLIER_CREATED', 'Supplier', row.id)
        return supplierProjection(row)
      })
    },
    edit(id: string, value: z.infer<typeof input.editSupplier>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        const current = await supplierForChange(tx, id)
        await destination(tx, fields.destinationId)
        const scopeChanged = fields.category !== current.category ||
          (['country', 'district', 'location', 'destinationId'] as const).some(key => fields[key] !== undefined && fields[key] !== current[key])
        const row = await tx.supplier.update({ where: { id }, data: { ...fields, updatedAt: nextVersion(current, version),
          verificationStatus: scopeChanged ? 'PENDING' : undefined }, select: supplierDetail })
        await audit(tx, actor, 'SUPPLIER_UPDATED', 'Supplier', id)
        return supplierProjection(row)
      })
    },
    lifecycle(id: string, version: string, lifecycle: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'ARCHIVED', actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const row = await supplierForChange(tx, id, false)
        if (row.lifecycle === lifecycle || (row.lifecycle === 'ARCHIVED' && lifecycle !== 'ACTIVE')) throw conflict('This supplier lifecycle action is unavailable.')
        const saved = await tx.supplier.update({ where: { id }, data: { lifecycle, active: lifecycle === 'ACTIVE',
          verificationStatus: lifecycle === 'ACTIVE' ? 'PENDING' : undefined, updatedAt: nextVersion(row, version) }, select: supplierDetail })
        await audit(tx, actor, 'SUPPLIER_LIFECYCLE', 'Supplier', id)
        return supplierProjection(saved)
      })
    },
    contacts(id: string, q: Query) {
      const db = getDb()
      const where = withSupplier(id)
      return pageOf(db, db.supplierContact.findMany({ where, select: contactSelect, ...paging(q) }), db.supplierContact.count({ where }))
    },
    createContact(id: string, value: z.infer<typeof input.createContact>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await supplierForChange(tx, id)
        const row = await tx.supplierContact.create({ data: { ...value, supplierId: id }, select: contactSelect })
        await audit(tx, actor, 'SUPPLIER_CONTACT_SAVED', 'Supplier', id)
        return row
      })
    },
    editContact(id: string, childId: string, value: z.infer<typeof input.editContact>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        await supplierForChange(tx, id)
        const current = await tx.supplierContact.findFirst({ where: { id: childId, supplierId: id }, select: { updatedAt: true } })
        if (!current) throw notFound()
        const row = await tx.supplierContact.update({ where: { id: childId }, data: { ...fields, updatedAt: nextVersion(current, version) }, select: contactSelect })
        await audit(tx, actor, 'SUPPLIER_CONTACT_SAVED', 'Supplier', id)
        return row
      })
    },
    services(id: string, q: Query) {
      const db = getDb()
      const where = withSupplier(id)
      return pageOf(db, db.supplierService.findMany({ where, select: serviceSelect, ...paging(q) }), db.supplierService.count({ where }))
    },
    createService(id: string, value: z.infer<typeof input.createService>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await supplierForChange(tx, id)
        const row = await tx.supplierService.create({ data: { ...value, supplierId: id }, select: serviceSelect })
        await audit(tx, actor, 'SUPPLIER_SERVICE_SAVED', 'Supplier', id)
        return row
      })
    },
    editService(id: string, childId: string, value: z.infer<typeof input.editService>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        await supplierForChange(tx, id)
        const current = await tx.supplierService.findFirst({ where: { id: childId, supplierId: id }, select: { updatedAt: true } })
        if (!current) throw notFound()
        const row = await tx.supplierService.update({ where: { id: childId }, data: { ...fields, updatedAt: nextVersion(current, version) }, select: serviceSelect })
        await audit(tx, actor, 'SUPPLIER_SERVICE_SAVED', 'Supplier', id)
        return row
      })
    },
    async rates(id: string, q: Query) {
      const db = getDb()
      const where = withSupplier(id)
      const { data, total } = await pageOf(db, db.supplierRate.findMany({ where, select: rateSelect, ...paging(q, 'validFrom') }), db.supplierRate.count({ where }))
      return { total, data: data.map(rate => ({ ...rate, validity: rateValidity(rate) })) }
    },
    createRate(id: string, value: z.infer<typeof input.createRate>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await supplierForChange(tx, id)
        await childService(tx, id, value.serviceId)
        checkPercent(value.depositPercent)
        const row = await tx.supplierRate.create({ data: { ...value, supplierId: id }, select: rateSelect })
        await audit(tx, actor, 'SUPPLIER_RATE_RECORDED', 'Supplier', id)
        return row
      })
    },
    reviseRate(id: string, childId: string, value: z.infer<typeof input.reviseRate>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        await supplierForChange(tx, id)
        await childService(tx, id, fields.serviceId)
        checkPercent(fields.depositPercent)
        const current = await tx.supplierRate.findFirst({ where: { id: childId, supplierId: id }, select: rateSelect })
        if (!current) throw notFound()
        if (current.lifecycle !== 'ACTIVE' && current.lifecycle !== 'DRAFT') throw conflict('This historical rate cannot be revised.')
        const updatedAt = nextVersion(current, version)
        if (current.lifecycle === 'DRAFT') {
          const row = await tx.supplierRate.update({ where: { id: childId }, data: { ...fields, updatedAt }, select: rateSelect })
          await audit(tx, actor, 'SUPPLIER_RATE_RECORDED', 'Supplier', id)
          return row
        }
        await tx.supplierRate.update({ where: { id: childId }, data: { updatedAt } })
        const row = await tx.supplierRate.create({ data: { ...fields, supplierId: id, previousRateId: childId }, select: rateSelect })
        await audit(tx, actor, 'SUPPLIER_RATE_RECORDED', 'Supplier', id)
        return row
      })
    },
    rateLifecycle(id: string, childId: string, version: string, activate: boolean, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await supplierForChange(tx, id)
        const current = await tx.supplierRate.findFirst({ where: { id: childId, supplierId: id }, select: rateSelect })
        if (!current) throw notFound()
        const updatedAt = nextVersion(current, version)
        if (activate ? current.lifecycle !== 'DRAFT' : !['DRAFT', 'ACTIVE'].includes(current.lifecycle)) throw conflict('This rate action is unavailable.')
        if (activate) {
          await childService(tx, id, current.serviceId)
          const overlap = await tx.supplierRate.findFirst({ where: {
            supplierId: id, lifecycle: 'ACTIVE', serviceId: current.serviceId, rateType: { equals: current.rateType, mode: 'insensitive' },
            currency: current.currency, unit: current.unit, occupancy: current.occupancy,
            id: current.previousRateId ? { not: current.previousRateId } : undefined,
            ...(current.validUntil ? { validFrom: { lte: current.validUntil } } : {}),
            OR: [{ validUntil: null }, { validUntil: { gte: current.validFrom } }],
          }, select: { id: true } })
          if (overlap) throw conflict('An active rate already covers part of that date range.')
          if (current.previousRateId) await tx.supplierRate.updateMany({ where: { id: current.previousRateId, lifecycle: 'ACTIVE' },
            data: { lifecycle: 'SUPERSEDED', updatedAt } })
        }
        const row = await tx.supplierRate.update({ where: { id: childId }, data: { lifecycle: activate ? 'ACTIVE' : 'ARCHIVED',
          confirmedAt: activate ? new Date() : undefined, updatedAt }, select: rateSelect })
        await audit(tx, actor, 'SUPPLIER_RATE_CHANGED', 'Supplier', id)
        return row
      })
    },
    availability(id: string, q: Query) {
      const db = getDb()
      const where = withSupplier(id)
      return pageOf(db, db.supplierAvailability.findMany({ where, select: availabilitySelect, ...paging(q, 'checkedAt') }), db.supplierAvailability.count({ where }))
    },
    recordAvailability(id: string, value: z.infer<typeof input.availability>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await supplierForChange(tx, id)
        await childService(tx, id, value.serviceId)
        if (value.checkedAt.getTime() > Date.now()) throw badInput('The observation time cannot be in the future.')
        if (value.quantity != null && ['UNKNOWN', 'ON_REQUEST'].includes(value.status)) throw badInput('Leave quantity unset for unknown or on-request availability.')
        const row = await tx.supplierAvailability.create({ data: { ...value, supplierId: id, recordedById: actor.id }, select: availabilitySelect })
        await audit(tx, actor, 'SUPPLIER_AVAILABILITY_RECORDED', 'Supplier', id)
        return row
      })
    },
    verifications(id: string, q: Query) {
      const db = getDb()
      const where = withSupplier(id)
      return pageOf(db, db.supplierVerification.findMany({ where, select: verificationSelect, ...paging(q, 'reviewedAt') }), db.supplierVerification.count({ where }))
    },
    recordVerification(id: string, value: z.infer<typeof input.verifySupplier> | z.infer<typeof input.recordEvidence>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        const { version, ...fields } = value
        const current = await supplierForChange(tx, id)
        const decision = 'decision' in fields ? fields.decision : 'PENDING'
        if (decision === 'VERIFIED') {
          if (!enoughEvidence(fields)) throw badInput('Registration, insurance and safety requirements must be resolved before approval.')
          if (Object.values(fields).includes('NOT_APPLICABLE') && !fields.reason) throw badInput('Explain which requirements do not apply.')
          if (fields.expiresOn && fields.expiresOn.toISOString().slice(0, 10) < businessDate()) throw badInput('Verification expiry cannot be in the past.')
        }
        if (decision === 'REJECTED' && !fields.reason) throw badInput('Record a rejection reason.')
        const updatedAt = nextVersion(current, version)
        const row = await tx.supplierVerification.create({ data: { ...fields, decision, supplierId: id, reviewerId: actor.id }, select: verificationSelect })
        await tx.supplier.update({ where: { id }, data: { verificationStatus: decision, updatedAt } })
        await audit(tx, actor, 'SUPPLIER_VERIFICATION_RECORDED', 'Supplier', id)
        return row
      })
    },
    async evaluations(id: string, q: Query) {
      const db = getDb()
      const where = withSupplier(id)
      const { data, total } = await pageOf(db, db.supplierEvaluation.findMany({ where, select: evaluationSelect, ...paging(q, 'evaluatedAt') }), db.supplierEvaluation.count({ where }))
      return { data: data.map(row => ({ ...row, weightedScore: evaluationScore(row) })), total }
    },
    evaluate(id: string, value: z.infer<typeof input.evaluation>, actor: Actor) {
      return businessWrite(getDb(), async tx => {
        await supplierForChange(tx, id)
        const row = await tx.supplierEvaluation.create({ data: { ...value, supplierId: id, evaluatorId: actor.id }, select: evaluationSelect })
        await audit(tx, actor, 'SUPPLIER_EVALUATED', 'Supplier', id)
        return { ...row, weightedScore: evaluationScore(row) }
      })
    },
  }
}
