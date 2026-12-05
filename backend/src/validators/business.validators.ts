import { z } from 'zod'

const text = (max: number) => z.string().trim().min(1).max(max)
const optionalText = (max: number) => text(max).nullish()
const currency = z.enum(['LKR', 'USD', 'GBP', 'EUR'])
const decimal = z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/)
const date = z.iso.date().transform(value => new Date(value + 'T00:00:00Z'))
const instant = z.iso.datetime({ offset: true }).transform(value => new Date(value))
const id = z.uuid()
const version = z.iso.datetime({ precision: 3 })
const contact = z.enum(['EMAIL', 'PHONE', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'IN_PERSON', 'OTHER'])
const priority = z.enum(['LOW', 'NORMAL', 'HIGH'])
const serviceId = id.nullish()
const list = z.strictObject({
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().trim().max(100).default(''),
  sort: z.enum(['newest', 'oldest']).default('newest'),
})
export const customersQuery = list.extend({ status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional() })
export const operationalStatus = z.enum(['NEW', 'CONTACTED', 'REQUIREMENTS_GATHERING', 'AVAILABILITY_CHECK', 'READY_FOR_QUOTATION', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED'])
const source = z.enum(['WEBSITE', 'EMAIL', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'REFERRAL', 'PHONE', 'OTHER'])
const supplierCategory = z.enum(['HOTEL', 'TRANSPORT', 'GUIDE', 'SAFARI', 'ACTIVITY', 'OTHER'])
const supplierLifecycle = z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED'])
const verification = z.enum(['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED'])
const followStatus = z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'])
const availabilityStatus = z.enum(['UNKNOWN', 'AVAILABLE', 'LIMITED', 'UNAVAILABLE', 'ON_REQUEST'])
export const inquiriesQuery = list.extend({
  customerId: id.optional(), status: operationalStatus.optional(), source: source.optional(),
  assignee: id.optional(), priority: priority.optional(), from: date.optional(), to: date.optional(),
}).refine(q => !q.from || !q.to || q.from <= q.to, 'End date must follow start date.')
export const followUpsQuery = list.extend({
  customerId: id.optional(), inquiryId: id.optional(), status: followStatus.optional(),
  queue: z.enum(['today', 'upcoming', 'overdue']).optional(), mine: z.literal('true').optional(),
})
export const suppliersQuery = list.extend({
  category: supplierCategory.optional(), status: supplierLifecycle.optional(), verification: verification.optional(),
  destinationId: id.optional(), service: text(100).optional(), language: text(40).optional(),
  rateCurrency: currency.optional(), rateDay: date.optional(), observedAvailability: availabilityStatus.optional(),
})
export const historyQuery = list.pick({ page: true, limit: true, sort: true })
export const communicationQuery = historyQuery.extend({ inquiryId: id.optional() })
export const params = z.strictObject({ id })
export const childParams = params.extend({ childId: id })
export const versioned = z.strictObject({ version })
export const lifecycleChange = versioned.extend({ reason: text(300) })

const phone = z.string().trim().regex(/^\+[1-9]\d{6,14}$/, 'Use an international number beginning with +.')
const customer = z.strictObject({
  firstName: text(80), lastName: text(80),
  email: z.email().max(254).transform(value => value.toLowerCase()).nullish(),
  phone: phone.nullish(), country: z.string().trim().regex(/^[A-Z]{2}$/).nullish(),
  preferredLanguage: z.string().trim().regex(/^[a-z]{2,3}(?:-[A-Z]{2})?$/).nullish(),
  preferredChannel: contact.nullish(), travelStyle: optionalText(100), accommodationPreference: optionalText(200),
  interests: z.array(text(80)).max(12).default([]), internalNotes: optionalText(1000),
  crmStatus: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
})
function hasContact(value: z.infer<typeof customer>) {
  return Boolean(value.email || value.phone) &&
    (value.preferredChannel !== 'EMAIL' || Boolean(value.email)) &&
    (!['PHONE', 'WHATSAPP'].some(channel => value.preferredChannel === channel) || Boolean(value.phone))
}
export const createCustomer = customer.refine(hasContact, 'Supply a contact method that matches the contact preference.')
export const editCustomer = customer.extend({ version }).refine(hasContact, 'Supply a contact method that matches the contact preference.')

const inquiry = z.strictObject({
  source, receivedAt: instant, arrivalDate: date.nullish(), departureDate: date.nullish(), flexibleDates: z.boolean().default(false),
  preferredDuration: optionalText(80), adults: z.number().int().min(1).max(60), children: z.number().int().min(0).max(60),
  travelStyle: optionalText(100), travelInterests: z.array(text(80)).max(12).default([]),
  accommodationPreferences: optionalText(200), transportPreference: optionalText(200), tourId: id.nullish(),
  destinationIds: z.array(id).max(20).default([]), experienceIds: z.array(id).max(20).default([]),
  budgetMin: decimal.nullish(), budgetMax: decimal.nullish(), currency: currency.nullish(),
  priority: priority.default('NORMAL'), internalNotes: optionalText(1000),
})
function inquiryBounds(value: z.infer<typeof inquiry>) {
  return (!value.arrivalDate || !value.departureDate || value.arrivalDate <= value.departureDate) &&
    (value.budgetMin == null && value.budgetMax == null || Boolean(value.currency)) &&
    new Set(value.destinationIds).size === value.destinationIds.length && new Set(value.experienceIds).size === value.experienceIds.length
}
export const createInquiry = inquiry.extend({ customerId: id, assignedToId: id.nullish() }).refine(inquiryBounds, 'Check travel dates, preferences and budget currency.')
export const editInquiry = inquiry.extend({ version }).refine(inquiryBounds, 'Check travel dates, preferences and budget currency.')
export const assignInquiry = versioned.extend({ assignedToId: id.nullable() })
export const changeInquiry = versioned.extend({ status: operationalStatus, reason: optionalText(300) })

export const communication = z.strictObject({
  inquiryId: id.nullish(), correctionOfId: id.nullish(), channel: contact, direction: z.enum(['INBOUND', 'OUTBOUND', 'INTERNAL']),
  occurredAt: instant, subject: text(120), summary: text(1000),
})
const followUp = z.strictObject({ assignedToId: id, title: text(120), description: optionalText(800), dueAt: instant, priority: priority.default('NORMAL') })
export const createFollowUp = followUp.extend({ customerId: id, inquiryId: id.nullish() })
export const editFollowUp = followUp.extend({ version })
export const changeFollowUp = versioned.extend({ status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']) })

const supplier = z.strictObject({
  businessName: text(150), tradingName: optionalText(150), category: supplierCategory, serviceDescription: optionalText(500),
  country: z.string().trim().regex(/^[A-Z]{2}$/).nullish(), district: optionalText(100), location: optionalText(150),
  address: optionalText(200), website: z.url({ protocol: /^https?$/ }).max(240).nullish(), destinationId: id.nullish(),
  internalNotes: optionalText(1000),
})
export const createSupplier = supplier
export const editSupplier = supplier.extend({ version })
const supplierContact = z.strictObject({
  name: text(100), position: optionalText(80), email: z.email().max(254).nullish(), phone: phone.nullish(),
  channel: contact.nullish(), primary: z.boolean().default(false), active: z.boolean().default(true),
})
export const createContact = supplierContact
export const editContact = supplierContact.extend({ version })
const positive = z.number().int().min(1).max(10000).nullish()
const nonnegative = z.number().int().min(0).max(10000).nullish()
const supplierService = z.strictObject({
  name: text(120), description: optionalText(500), serviceArea: optionalText(150), languages: z.array(text(40)).max(15).default([]),
  capacity: positive, occupancy: positive, minimumAge: nonnegative, mealPlan: optionalText(50), vehicleCategory: optionalText(80),
  luggageCapacity: nonnegative, airConditioning: z.boolean().nullish(), durationMinutes: positive, noticeHours: nonnegative,
  safetyNotes: optionalText(700), active: z.boolean().default(true),
})
export const createService = supplierService
export const editService = supplierService.extend({ version })
const rate = z.strictObject({
  serviceId, name: text(120), rateType: text(80), currency, amount: decimal,
  unit: z.enum(['PER_ROOM_PER_NIGHT', 'PER_PERSON', 'PER_PERSON_PER_NIGHT', 'PER_VEHICLE_PER_DAY', 'PER_VEHICLE_PER_TRIP', 'PER_KILOMETER', 'PER_GUIDE_PER_DAY', 'PER_ACTIVITY', 'PER_GROUP', 'FLAT_RATE']),
  validFrom: date, validUntil: date.nullish(), minimumQuantity: positive, occupancy: positive,
  taxTreatment: optionalText(120), depositPercent: decimal.nullish(), paymentTerms: optionalText(500), cancellationTerms: optionalText(500),
  inclusions: optionalText(500), exclusions: optionalText(500), sourceNotes: optionalText(500),
})
const rateBounds = (value: z.infer<typeof rate>) => !value.validUntil || value.validFrom <= value.validUntil
export const createRate = rate.refine(rateBounds, 'Rate dates are out of order.')
export const reviseRate = rate.extend({ version }).refine(rateBounds, 'Rate dates are out of order.')
export const availability = z.strictObject({
  serviceId, startDate: date, endDate: date, status: availabilityStatus, quantity: nonnegative,
  source: text(150), checkedAt: instant, notes: optionalText(500),
}).refine(v => v.startDate <= v.endDate, 'Availability dates are out of order.')
const assessment = z.enum(['SATISFIED', 'NOT_APPLICABLE', 'UNKNOWN', 'MISSING'])
const evidence = versioned.extend({
  evidenceSummary: text(700), registrationAssessment: assessment, insuranceAssessment: assessment,
  safetyAssessment: assessment, reason: optionalText(300), expiresOn: date.nullish(),
})
export const recordEvidence = evidence
export const verifySupplier = evidence.extend({ decision: z.enum(['VERIFIED', 'REJECTED']) })
const score = z.number().int().min(0).max(5).nullish()
export const evaluation = z.strictObject({ safetyLegal: score, quality: score, price: score, reliability: score, communication: score, notes: optionalText(800) })
