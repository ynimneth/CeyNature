import express, { Router, type Request, type RequestHandler } from 'express'
import { z } from 'zod'
import type { createAuthController } from '../controllers/auth.controller.ts'
import { businessDetail, businessList, businessMutation } from '../controllers/business.controller.ts'
import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from '../middleware/auth.middleware.ts'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import { searchContains } from '../repositories/business.repository.ts'
import { createCrmService } from '../services/crm.service.ts'
import { createSupplierBusinessService } from '../services/supplier-business.service.ts'
import { businessDayRange, businessAuditLabels } from '../services/business-shared.ts'
import { getPrismaClient } from '../services/prisma.ts'
import { env } from '../config/env.ts'
import * as input from '../validators/business.validators.ts'
import { sendError } from '../utils/api-response.ts'

const json: RequestHandler = (req, res, next) => {
  if (!req.is('application/json')) {
    sendError(res, 415, 'INVALID_REQUEST_BODY', 'Send an application/json request body.')
    return
  }
  next()
}
const privateResponse: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store')
  res.set('X-Robots-Tag', 'noindex, nofollow')
  next()
}
const id = (request: Request) => input.params.parse(request.params).id
const child = (request: Request) => input.childParams.parse(request.params)
const options = z.strictObject({
  kind: z.enum(['assignees', 'customers', 'tours', 'destinations', 'experiences', 'inquiries', 'services']),
  search: z.string().trim().max(100).default(''), scope: z.uuid().optional(),
})

export function createBusinessRoutes(authenticate: ReturnType<typeof createAuthController>['authenticate'],
  auth: AuthRepository, origins: ReadonlySet<string>, getDb = getPrismaClient) {
  const router = Router()
  const crm = createCrmService(getDb)
  const suppliers = createSupplierBusinessService(getDb)
  const guarded = [privateResponse, requireAuthentication(authenticate), requirePermission('accessBusiness', auth)]
  const owner = requirePermission('manageBusinessLifecycle', auth)
  const write = [requireTrustedOrigin(origins), requireSessionCsrf, json, express.json({ limit: '16kb' })]
  router.use(['/business', '/customers', '/inquiries', '/follow-ups', '/suppliers'], ...guarded)

  router.get('/customers', businessList(input.customersQuery, crm.customers))
  router.post('/customers', ...write, businessMutation(input.createCustomer, crm.createCustomer, 201))
  router.get('/customers/:id', businessDetail(req => crm.customer(id(req))))
  router.patch('/customers/:id', ...write, businessMutation(input.editCustomer, (body, actor, req) => crm.editCustomer(id(req), body, actor)))
  for (const action of ['archive', 'restore'] as const) {
    router.post('/customers/:id/' + action, owner, ...write, businessMutation(input.versioned, (body, actor, req) => crm.customerLifecycle(id(req), body.version, action === 'archive', actor)))
  }
  router.get('/customers/:id/communications', businessList(input.communicationQuery, (q, req) => crm.communications(id(req), q)))
  router.post('/customers/:id/communications', ...write, businessMutation(input.communication, (body, actor, req) => crm.recordCommunication(id(req), body, actor), 201))

  router.get('/inquiries', businessList(input.inquiriesQuery, crm.inquiries))
  router.post('/inquiries', ...write, businessMutation(input.createInquiry, crm.createInquiry, 201))
  router.get('/inquiries/:id', businessDetail(req => crm.inquiry(id(req), req.auth!.user)))
  router.patch('/inquiries/:id', ...write, businessMutation(input.editInquiry, (body, actor, req) => crm.editInquiry(id(req), body, actor)))
  router.post('/inquiries/:id/assign', ...write, businessMutation(input.assignInquiry, (body, actor, req) => crm.assign(id(req), body, actor)))
  router.post('/inquiries/:id/status', ...write, businessMutation(input.changeInquiry, (body, actor, req) => crm.transition(id(req), body, actor)))
  router.get('/inquiries/:id/history', businessList(input.historyQuery, (q, req) => crm.inquiryHistory(id(req), q)))

  router.get('/follow-ups', businessList(input.followUpsQuery, (q, req) => crm.tasks(q, req.auth!.user)))
  router.post('/follow-ups', ...write, businessMutation(input.createFollowUp, crm.createTask, 201))
  router.get('/follow-ups/:id', businessDetail(req => crm.task(id(req))))
  router.patch('/follow-ups/:id', ...write, businessMutation(input.editFollowUp, (body, actor, req) => crm.editTask(id(req), body, actor)))
  router.post('/follow-ups/:id/status', ...write, businessMutation(input.changeFollowUp, (body, actor, req) => crm.changeTask(id(req), body, actor)))
  for (const [path, status] of [['complete', 'COMPLETED'], ['cancel', 'CANCELLED']] as const) {
    router.post('/follow-ups/:id/' + path, ...write, businessMutation(input.versioned, (body, actor, req) => crm.changeTask(id(req), { ...body, status }, actor)))
  }

  router.get('/suppliers', businessList(input.suppliersQuery, suppliers.list))
  router.post('/suppliers', ...write, businessMutation(input.createSupplier, suppliers.create, 201))
  router.get('/suppliers/:id', businessDetail(req => suppliers.detail(id(req))))
  router.patch('/suppliers/:id', ...write, businessMutation(input.editSupplier, (body, actor, req) => suppliers.edit(id(req), body, actor)))
  for (const [action, status] of [['archive', 'ARCHIVED'], ['restore', 'ACTIVE'], ['suspend', 'SUSPENDED'], ['deactivate', 'INACTIVE']] as const) {
    router.post('/suppliers/:id/' + action, owner, ...write, businessMutation(input.versioned, (body, actor, req) => suppliers.lifecycle(id(req), body.version, status, actor)))
  }
  router.get('/suppliers/:id/contacts', businessList(input.historyQuery, (q, req) => suppliers.contacts(id(req), q)))
  router.post('/suppliers/:id/contacts', ...write, businessMutation(input.createContact, (body, actor, req) => suppliers.createContact(id(req), body, actor), 201))
  router.patch('/suppliers/:id/contacts/:childId', ...write, businessMutation(input.editContact, (body, actor, req) => {
    const p = child(req)
    return suppliers.editContact(p.id, p.childId, body, actor)
  }))
  router.get('/suppliers/:id/services', businessList(input.historyQuery, (q, req) => suppliers.services(id(req), q)))
  router.post('/suppliers/:id/services', ...write, businessMutation(input.createService, (body, actor, req) => suppliers.createService(id(req), body, actor), 201))
  router.patch('/suppliers/:id/services/:childId', ...write, businessMutation(input.editService, (body, actor, req) => {
    const p = child(req)
    return suppliers.editService(p.id, p.childId, body, actor)
  }))
  router.get('/suppliers/:id/rates', businessList(input.historyQuery, (q, req) => suppliers.rates(id(req), q)))
  router.post('/suppliers/:id/rates', ...write, businessMutation(input.createRate, (body, actor, req) => suppliers.createRate(id(req), body, actor), 201))
  router.patch('/suppliers/:id/rates/:childId', ...write, businessMutation(input.reviseRate, (body, actor, req) => {
    const p = child(req)
    return suppliers.reviseRate(p.id, p.childId, body, actor)
  }))
  for (const action of ['activate', 'archive'] as const) {
    router.post('/suppliers/:id/rates/:childId/' + action, ...write, businessMutation(input.versioned, (body, actor, req) => {
      const p = child(req)
      return suppliers.rateLifecycle(p.id, p.childId, body.version, action === 'activate', actor)
    }))
  }
  router.get('/suppliers/:id/availability', businessList(input.historyQuery, (q, req) => suppliers.availability(id(req), q)))
  router.post('/suppliers/:id/availability', ...write, businessMutation(input.availability, (body, actor, req) => suppliers.recordAvailability(id(req), body, actor), 201))
  router.get('/suppliers/:id/verifications', businessList(input.historyQuery, (q, req) => suppliers.verifications(id(req), q)))
  router.post('/suppliers/:id/verifications', ...write, businessMutation(input.recordEvidence, (body, actor, req) => suppliers.recordVerification(id(req), body, actor), 201))
  router.post('/suppliers/:id/verifications/decision', owner, ...write, businessMutation(input.verifySupplier, (body, actor, req) => suppliers.recordVerification(id(req), body, actor), 201))
  router.get('/suppliers/:id/evaluations', businessList(input.historyQuery, (q, req) => suppliers.evaluations(id(req), q)))
  router.post('/suppliers/:id/evaluations', ...write, businessMutation(input.evaluation, (body, actor, req) => suppliers.evaluate(id(req), body, actor), 201))

  router.get('/business/options', businessDetail(async req => {
    const { kind, scope, search } = options.parse(req.query)
    const db = getDb()
    const contains = searchContains(search)
    const bounds = { orderBy: { id: 'asc' as const }, take: 25 }
    switch (kind) {
      case 'assignees':
        return (await db.user.findMany({ ...bounds, where: { name: contains, status: 'ACTIVE', activation: null, role: { in: ['OWNER', 'ADMIN'] } }, select: { id: true, name: true } })).map(row => ({ id: row.id, label: row.name }))
      case 'customers':
        return (await db.customer.findMany({ ...bounds, where: { crmStatus: 'ACTIVE', OR: [{ firstName: contains }, { lastName: contains }] }, select: { id: true, firstName: true, lastName: true } })).map(row => ({ id: row.id, label: row.firstName + ' ' + row.lastName }))
      case 'tours':
        return (await db.tour.findMany({ ...bounds, where: { title: contains, publicationStatus: { not: 'ARCHIVED' } }, select: { id: true, title: true } })).map(row => ({ id: row.id, label: row.title }))
      case 'destinations':
        return (await db.destination.findMany({ ...bounds, where: { name: contains, publicationStatus: { not: 'ARCHIVED' } }, select: { id: true, name: true } })).map(row => ({ id: row.id, label: row.name }))
      case 'experiences':
        return (await db.experience.findMany({ ...bounds, where: { title: contains, publicationStatus: { not: 'ARCHIVED' } }, select: { id: true, title: true } })).map(row => ({ id: row.id, label: row.title }))
      case 'inquiries':
        if (!scope) return []
        return (await db.inquiry.findMany({ ...bounds, where: { customerId: scope, reference: contains }, select: { id: true, reference: true } })).map(row => ({ id: row.id, label: row.reference }))
      case 'services':
        if (!scope) return []
        return (await db.supplierService.findMany({ ...bounds, where: { supplierId: scope, name: contains, active: true }, select: { id: true, name: true } })).map(row => ({ id: row.id, label: row.name }))
    }
  }))
  router.get('/business/dashboard', businessDetail(async () => {
    const db = getDb()
    const now = new Date()
    const { start, end } = businessDayRange(now)
    const open = { in: ['PENDING', 'IN_PROGRESS'] as ('PENDING' | 'IN_PROGRESS')[] }
    const [activeCustomers, inquiries, dueToday, overdue, suppliersByLifecycle, supplierVerification, recent] = await db.$transaction([
      db.customer.count({ where: { crmStatus: 'ACTIVE' } }),
      db.inquiry.groupBy({ by: ['status'], _count: { _all: true }, orderBy: { status: 'asc' } }),
      db.followUpTask.count({ where: { status: open, dueAt: { gte: start, lt: end } } }),
      db.followUpTask.count({ where: { status: open, dueAt: { lt: now } } }),
      db.supplier.groupBy({ by: ['lifecycle'], _count: { _all: true }, orderBy: { lifecycle: 'asc' } }),
      db.supplier.groupBy({ by: ['verificationStatus'], where: { lifecycle: 'ACTIVE' }, _count: { _all: true }, orderBy: { verificationStatus: 'asc' } }),
      db.auditLog.findMany({ where: { action: { in: Object.keys(businessAuditLabels) } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 8,
        select: { id: true, action: true, createdAt: true } }),
    ], { isolationLevel: 'RepeatableRead' })
    return { prelaunch: env.PRELAUNCH_MODE, activeCustomers, inquiries, dueToday, overdue, suppliersByLifecycle, supplierVerification,
      recent: recent.map(row => ({ id: row.id, label: businessAuditLabels[row.action as keyof typeof businessAuditLabels], createdAt: row.createdAt })) }
  }))
  return router
}
