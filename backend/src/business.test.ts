import { describe, expect, it, vi } from 'vitest'
import type { PrismaClient } from './generated/prisma/client.ts'
import { businessDayRange, businessWrite } from './services/business-shared.ts'
import { evaluationScore, rateValidity } from './services/supplier-business.service.ts'
import { createInquiry, evaluation } from './validators/business.validators.ts'

describe('Phase 05 business rules', () => {
  it('keeps development and recovery databases outside the synthetic write boundary', async () => {
    const change = vi.fn()
    for (const database of ['ceynature_tours', 'ceynature_auth_test_04f_recovery_f2ac93b8']) {
      const tx = { $queryRaw: async () => [{ database, schema: 'public', loopback: true }] }
      const db = { $transaction: async (run: (client: typeof tx) => Promise<unknown>) => run(tx) } as unknown as PrismaClient
      await expect(businessWrite(db, change)).rejects.toMatchObject({ status: 403, code: 'BUSINESS_WRITE_DISABLED' })
    }
    expect(change).not.toHaveBeenCalled()
  })
  it('calculates the Colombo business day independently of the host timezone', () => {
    const { start, end } = businessDayRange(new Date('2026-12-04T20:00:00.000Z'))
    expect(start.toISOString()).toBe('2026-12-04T18:30:00.000Z')
    expect(end.toISOString()).toBe('2026-12-05T18:30:00.000Z')
  })
  it('treats zero as a score and missing criteria as incomplete', () => {
    const complete = { safetyLegal: 0, quality: 5, price: 5, reliability: 5, communication: 5 }
    expect(evaluationScore(evaluation.parse(complete))).toBe(70)
    expect(evaluationScore(evaluation.parse({ ...complete, safetyLegal: null }))).toBeNull()
    expect(evaluation.safeParse({ ...complete, safetyLegal: 6 }).success).toBe(false)
  })
  it('distinguishes unconfirmed, scheduled, current and expired supplier rates', () => {
    const rate = { lifecycle: 'ACTIVE', confirmedAt: new Date('2026-12-01'), validFrom: new Date('2026-12-05'), validUntil: new Date('2026-12-07') }
    expect(rateValidity({ ...rate, confirmedAt: null })).toBe('UNCONFIRMED')
    expect(rateValidity(rate, new Date('2026-12-04T18:29:00Z'))).toBe('FUTURE')
    expect(rateValidity(rate, new Date('2026-12-04T18:30:00Z'))).toBe('WITHIN_VALIDITY')
    expect(rateValidity(rate, new Date('2026-12-07T18:30:00Z'))).toBe('EXPIRED')
    expect(rateValidity({ ...rate, lifecycle: 'SUPERSEDED' })).toBe('HISTORICAL')
  })
  it('rejects unsupported fields and strict Decimal or travel input violations', () => {
    const valid = {
      customerId: 'f8336282-7502-46a6-8fb9-71ca415ebc02',
      source: 'PHONE', receivedAt: '2026-12-04T20:00:00Z', adults: 2, children: 0,
    }
    expect(createInquiry.safeParse({ ...valid, budgetMin: '10.00', currency: 'USD' }).success).toBe(true)
    expect(createInquiry.safeParse({ ...valid, budgetMin: '10.001', currency: 'USD' }).success).toBe(false)
    expect(createInquiry.safeParse({ ...valid, budgetMin: '10.00' }).success).toBe(false)
    expect(createInquiry.safeParse({ ...valid, status: 'CONFIRMED' }).success).toBe(false)
    expect(createInquiry.safeParse({ ...valid, arrivalDate: '2027-01-03', departureDate: '2027-01-02' }).success).toBe(false)
  })
})
