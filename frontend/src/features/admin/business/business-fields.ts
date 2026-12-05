export const labels = {
  customers: 'Customers', inquiries: 'Inquiries', 'follow-ups': 'Follow-ups', suppliers: 'Suppliers',
} as const
export type BusinessKind = keyof typeof labels
export type OptionKind = 'assignees' | 'customers' | 'tours' | 'destinations' | 'experiences' | 'inquiries' | 'services'
export type Field = {
  key: string; label: string; required?: boolean; type?: 'text' | 'textarea' | 'date' | 'instant' | 'integer' | 'decimal' | 'check' | 'list' | 'email' | 'url'
  choices?: readonly string[]; relation?: OptionKind; multiple?: boolean; max?: number; min?: number; checked?: boolean
}
export const readable = (value: string) => value.toLowerCase().replaceAll('_', ' ').replace(/^./, char => char.toUpperCase())
const field = (key: string, label: string, type?: Field['type'], required = false, max?: number): Field => ({ key, label, type, required, max })
const select = (key: string, label: string, choices: readonly string[], required = false): Field => ({ key, label, choices, required })
const relation = (key: string, label: string, source: OptionKind, required = false, multiple = false): Field => ({ key, label, relation: source, required, multiple })
const toggle = (key: string, label: string, checked = false): Field => ({ key, label, type: 'check', checked })
export const sources = ['WEBSITE', 'EMAIL', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'REFERRAL', 'PHONE', 'OTHER']
export const priorities = ['NORMAL', 'LOW', 'HIGH']
export const inquiryStates = ['NEW', 'CONTACTED', 'REQUIREMENTS_GATHERING', 'AVAILABILITY_CHECK', 'READY_FOR_QUOTATION', 'ON_HOLD', 'CLOSED_LOST', 'CANCELLED']
export const supplierCategories = ['HOTEL', 'TRANSPORT', 'GUIDE', 'SAFARI', 'ACTIVITY', 'OTHER']
const channels = ['EMAIL', 'PHONE', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'IN_PERSON', 'OTHER']
const currencies = ['LKR', 'USD', 'GBP', 'EUR']
const notes = field('internalNotes', 'Internal operational notes', 'textarea', false, 1000)
const customer = relation('customerId', 'Customer', 'customers', true)
const assignee = relation('assignedToId', 'Assigned to', 'assignees')
const inquiry = relation('inquiryId', 'Related inquiry', 'inquiries')
const service = relation('serviceId', 'Service', 'services')
const priority = select('priority', 'Priority', priorities, true)
const email = field('email', 'Email', 'email', false, 254)
const phone = field('phone', 'International phone (including +)', 'text', false, 16)

export const columns: Record<BusinessKind, Field[]> = {
  customers: [
    field('firstName', 'First name', 'text', true, 80), field('lastName', 'Last name', 'text', true, 80), email, phone,
    field('country', 'Country code (two uppercase letters)', 'text', false, 2),
    field('preferredLanguage', 'Language code', 'text', false, 6), select('preferredChannel', 'Preferred contact channel', channels),
    select('crmStatus', 'Lifecycle', ['ACTIVE', 'INACTIVE'], true),
    field('travelStyle', 'Travel style', 'text', false, 100), field('accommodationPreference', 'Accommodation preference', 'text', false, 200),
    field('interests', 'Interests (one per line)', 'list'), notes,
  ],
  inquiries: [
    select('source', 'Manual source classification', sources, true), field('receivedAt', 'Received at', 'instant', true),
    field('arrivalDate', 'Arrival', 'date'), field('departureDate', 'Departure', 'date'), toggle('flexibleDates', 'Dates are flexible'),
    field('preferredDuration', 'Estimated duration', 'text', false, 80),
    { ...field('adults', 'Adults', 'integer', true, 60), min: 1 }, field('children', 'Children', 'integer', true, 60),
    field('travelStyle', 'Travel style', 'text', false, 100), field('travelInterests', 'Interests (one per line)', 'list'),
    relation('destinationIds', 'Preferred destinations', 'destinations', false, true),
    relation('experienceIds', 'Preferred experiences', 'experiences', false, true), relation('tourId', 'Preferred tour', 'tours'),
    field('accommodationPreferences', 'Accommodation preference', 'text', false, 200), field('transportPreference', 'Transport preference', 'text', false, 200),
    field('budgetMin', 'Minimum budget', 'decimal'), field('budgetMax', 'Maximum budget', 'decimal'), select('currency', 'Budget currency', currencies),
    priority, notes,
  ],
  'follow-ups': [
    { ...assignee, required: true }, field('title', 'Title', 'text', true, 120),
    field('description', 'Task description', 'textarea', false, 800), field('dueAt', 'Due at', 'instant', true), priority,
  ],
  suppliers: [
    field('businessName', 'Business name', 'text', true, 150), field('tradingName', 'Trading name', 'text', false, 150),
    select('category', 'Category', supplierCategories, true), field('serviceDescription', 'Service description', 'textarea', false, 500),
    field('country', 'Country code (two uppercase letters)', 'text', false, 2), field('district', 'District', 'text', false, 100),
    field('location', 'City or service area', 'text', false, 150), field('address', 'Business address', 'text', false, 200),
    field('website', 'Website', 'url', false, 240), relation('destinationId', 'Related destination', 'destinations'), notes,
  ],
}
export const creationFields = {
  ...columns,
  inquiries: [customer, assignee, ...columns.inquiries],
  'follow-ups': [customer, inquiry, ...columns['follow-ups']],
}
export const assignFields = [assignee]
export const communicationFields = [
  inquiry, field('correctionOfId', 'Original entry ID if correcting', 'text', false, 36), select('channel', 'Channel', channels, true),
  select('direction', 'Direction', ['INBOUND', 'OUTBOUND', 'INTERNAL'], true),
  field('occurredAt', 'Occurred at', 'instant', true), field('subject', 'Subject', 'text', true, 120), field('summary', 'Concise summary', 'textarea', true, 1000),
]
const assessments = ['UNKNOWN', 'SATISFIED', 'NOT_APPLICABLE', 'MISSING']
const verificationFields = [
  field('evidenceSummary', 'Evidence summary', 'textarea', true, 700), select('registrationAssessment', 'Registration', assessments, true),
  select('insuranceAssessment', 'Insurance', assessments, true), select('safetyAssessment', 'Safety', assessments, true),
  field('reason', 'Reason or applicability explanation', 'textarea', false, 300), field('expiresOn', 'Expiry date', 'date'),
]
export const decisionFields = [select('decision', 'Decision', ['VERIFIED', 'REJECTED'], true), ...verificationFields]
export const supplierFields = {
  contacts: [field('name', 'Contact name', 'text', true, 100), field('position', 'Position', 'text', false, 80), email, phone,
    select('channel', 'Contact channel', channels), toggle('primary', 'Primary contact'), toggle('active', 'Active', true)],
  services: [field('name', 'Service name', 'text', true, 120), field('description', 'Description', 'textarea', false, 500),
    field('serviceArea', 'Service area', 'text', false, 150), field('languages', 'Languages (one per line)', 'list'),
    field('capacity', 'Capacity', 'integer'), field('occupancy', 'Occupancy', 'integer'), field('minimumAge', 'Minimum age', 'integer'),
    select('mealPlan', 'Meal plan', ['ROOM_ONLY', 'BED_AND_BREAKFAST', 'HALF_BOARD', 'FULL_BOARD', 'ALL_INCLUSIVE']),
    field('vehicleCategory', 'Vehicle category', 'text', false, 80), field('luggageCapacity', 'Luggage capacity', 'integer'),
    toggle('airConditioning', 'Air conditioning'), field('durationMinutes', 'Duration in minutes', 'integer'), field('noticeHours', 'Notice in hours', 'integer'),
    field('safetyNotes', 'Safety notes', 'textarea', false, 700), toggle('active', 'Active', true)],
  rates: [service, field('name', 'Rate name', 'text', true, 120), field('rateType', 'Rate type', 'text', true, 80),
    select('currency', 'Currency', currencies, true), field('amount', 'Amount', 'decimal', true),
    select('unit', 'Charging unit', ['PER_ROOM_PER_NIGHT', 'PER_PERSON', 'PER_PERSON_PER_NIGHT', 'PER_VEHICLE_PER_DAY', 'PER_VEHICLE_PER_TRIP',
      'PER_KILOMETER', 'PER_GUIDE_PER_DAY', 'PER_ACTIVITY', 'PER_GROUP', 'FLAT_RATE'], true),
    field('validFrom', 'Valid from', 'date', true), field('validUntil', 'Valid until', 'date'),
    field('minimumQuantity', 'Minimum quantity', 'integer'), field('occupancy', 'Occupancy', 'integer'),
    field('taxTreatment', 'Tax treatment', 'text', false, 120), field('depositPercent', 'Deposit percentage', 'decimal'),
    ...['paymentTerms', 'cancellationTerms', 'inclusions', 'exclusions', 'sourceNotes'].map((key, i) =>
      field(key, ['Payment terms', 'Cancellation terms', 'Inclusions', 'Exclusions', 'Source notes'][i], 'textarea', false, 500))],
  availability: [service, field('startDate', 'Observation applies from', 'date', true), field('endDate', 'Observation applies through', 'date', true),
    select('status', 'Reported status', ['UNKNOWN', 'AVAILABLE', 'LIMITED', 'UNAVAILABLE', 'ON_REQUEST'], true),
    field('quantity', 'Reported quantity', 'integer'), field('source', 'Source of observation', 'text', true, 150),
    field('checkedAt', 'Last checked', 'instant', true), field('notes', 'Observation notes', 'textarea', false, 500)],
  verifications: verificationFields,
  evaluations: [...['safetyLegal', 'quality', 'price', 'reliability', 'communication'].map((key, i) =>
    field(key, ['Legal and safety readiness', 'Service quality', 'Pricing competitiveness', 'Reliability', 'Communication'][i] + ' (0–5)', 'integer', false, 5)),
  field('notes', 'Evaluation notes', 'textarea', false, 800)],
} satisfies Record<string, Field[]>
export const textValue = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : ''
export function friendly(value: unknown): string {
  if (value == null || value === '') return 'Not recorded'
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number' || typeof value === 'string') return String(value)
  if (Array.isArray(value)) return value.length ? value.map(friendly).join(', ') : 'Not recorded'
  if (typeof value === 'object' && 'name' in value && typeof value.name === 'string') return value.name
  return 'Not recorded'
}
