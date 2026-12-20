import express from 'express'
import request from 'supertest'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { verifyLedger } from './config/ledger.ts'
import { describe, expect, it, vi } from 'vitest'
import { parseEnvironment } from './config/env.ts'
import { applyPreviewSecurity } from './middleware/production-security.ts'
import { hasPermission } from './middleware/auth.middleware.ts'
import { decision, eligibleText, changePublication } from './services/publication.ts'

const mock = vi.hoisted(() => ({
  user: { findFirst: vi.fn() }, blogPost: { findFirst: vi.fn(), updateMany: vi.fn() },
  auditLog: { create: vi.fn() },
  destination: { findFirst: vi.fn(), updateMany: vi.fn() },
  experience: { findFirst: vi.fn(), updateMany: vi.fn() },
  tour: { findFirst: vi.fn(), updateMany: vi.fn() },
  itineraryDay: { findFirst: vi.fn() },
}))
vi.mock('./services/prisma.ts', () => ({ getPrismaClient: () => ({
  $transaction: (run: (tx: typeof mock) => unknown) => run(mock),
}) }))

const host = 'ceynaturetours.com'
const origin = 'https://' + host
const db = 'ep-fixture.region.aws.neon.tech'
const profile = { NODE_ENV: 'production', PORT: '10000', PRELAUNCH_MODE: 'true', DEPLOYMENT_MODE: 'hosted',
  TRUST_PROXY: 'explicit', TRUSTED_PROXY_IPS: '10.0.0.2', FRONTEND_ORIGIN: origin,
  PRODUCTION_DB_HOST: db, MEDIA_STORAGE_DIR: '/var/data/ceynature-private',
  DATABASE_URL: 'postgresql://ceynature_runtime:' + encodeURIComponent('synthetic@only') + '@' + db + ':5432/ceynature_production' }

describe('hosted boundaries without external services', () => {
  it('pins migration history to the four files and rejects drift', () => {
    const dir = 'backend/prisma/migrations/'
    const rows = readdirSync(dir).filter(name => /^2/.test(name)).sort().map(migration_name => ({
      migration_name, checksum: createHash('sha256').update(readFileSync(dir + migration_name + '/migration.sql')).digest('hex'),
      finished_at: new Date(), rolled_back_at: null,
    }))
    verifyLedger(rows)
    expect(() => verifyLedger(rows.slice(1))).toThrow()
    expect(() => verifyLedger(rows.map(row => ({ ...row, checksum: '' })))).toThrow()
  })
  it('checks private attachments and stale versions before auditing a single transition', async () => {
    const target = { id: 'aa0a12dc-c16b-44ae-a86c-f7f998dbd993', kind: 'journal', slug: 'example', version: new Date().toISOString() }
    const approval = decision.parse({ ...target, action: 'PUBLISH', approvedFacts: true,
      approvedImageRights: true, informationalOnly: true, reviewId: 'REVIEW-1' })
    const row = { ...target, title: 'Article', excerpt: 'Summary', category: 'Travel', content: 'Body',
      seoTitle: null, seoDescription: null, coverImage: null, coverMediaId: null }
    mock.user.findFirst.mockResolvedValue({ id: 'owner' })
    mock.blogPost.findFirst.mockResolvedValueOnce({ ...row, coverMediaId: 'private' }).mockResolvedValue(row)
    await expect(changePublication(approval, 'owner')).rejects.toThrow()
    expect(mock.blogPost.updateMany).not.toHaveBeenCalled()
    mock.blogPost.updateMany.mockResolvedValueOnce({ count: 0 }).mockResolvedValue({ count: 1 })
    await expect(changePublication(approval, 'owner')).rejects.toThrow()
    expect(mock.auditLog.create).not.toHaveBeenCalled()
    await expect(changePublication(approval, 'owner')).resolves.toMatchObject({ publicationStatus: 'PUBLISHED' })
    await expect(changePublication(decision.parse({ ...target, action: 'WITHDRAW' }), 'owner'))
      .resolves.toMatchObject({ publicationStatus: 'DRAFT' })
    expect(mock.auditLog.create).toHaveBeenCalledTimes(2)
  })
  it.each(['tours','destinations','experiences'] as const)('guards dependencies and records both decisions for %s', async kind => {
    vi.clearAllMocks()
    const target = { id: 'aa0a12dc-c16b-44ae-a86c-f7f998dbd993', kind, slug: 'fixture', version: new Date().toISOString() }
    const publish = decision.parse({ ...target, action: 'PUBLISH', approvedFacts: true,
      approvedImageRights: true, informationalOnly: true, reviewId: 'FIXTURE-1' })
    const day = { dayNumber: 1, sortOrder: 1, title: 'Day', description: 'Fixture', activities: [],
      illustrativeAccommodation: null, destinationId: target.id, destination: { publicationStatus: 'PUBLISHED' } }
    const row = { ...target, title: 'Fixture', name: 'Fixture', region: 'Region', category: 'Sample',
      travelSeason: 'Season', attractions: [], shortDescription: 'Short', detailedDescription: 'Long',
      code: 'FIX-1', travelStyle: 'Sample', durationDays: 1, durationNights: 0, highlights: [],
      inclusions: [], exclusions: [], imageReferences: [], galleryImages: [], itineraryDays: [day], coverMediaId: null }
    const repo = kind === 'tours' ? mock.tour : kind === 'destinations' ? mock.destination : mock.experience
    mock.user.findFirst.mockResolvedValue({ id: 'owner' })
    repo.findFirst.mockResolvedValue(row)
    repo.updateMany.mockResolvedValue({ count: 1 })
    if (kind === 'tours') {
      repo.findFirst.mockResolvedValueOnce({ ...row, itineraryDays: [{ ...day, destination: { publicationStatus: 'DRAFT' } }] })
      await expect(changePublication(publish, 'owner')).rejects.toMatchObject({ status: 409 })
    }
    repo.findFirst.mockResolvedValueOnce({ ...row, coverMediaId: 'private' })
    await expect(changePublication(publish, 'owner')).rejects.toMatchObject({ status: 409 })
    expect(repo.updateMany).not.toHaveBeenCalled()
    const published = await changePublication(publish, 'owner')
    expect(published.publicationStatus).toBe('PUBLISHED')
    const withdraw = decision.parse({ ...target, version: published.updatedAt.toISOString(), action: 'WITHDRAW' })
    if (kind === 'destinations') {
      mock.itineraryDay.findFirst.mockResolvedValueOnce({ id: 'linked' }).mockResolvedValue(null)
      await expect(changePublication(withdraw, 'owner')).rejects.toMatchObject({ status: 409 })
    }
    expect(mock.auditLog.create).toHaveBeenCalledTimes(1)
    await expect(changePublication(withdraw, 'owner')).resolves.toMatchObject({ publicationStatus: 'DRAFT' })
    expect(repo.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
      where: { id: target.id, slug: target.slug, updatedAt: published.updatedAt, publicationStatus: 'PUBLISHED' },
    }))
    expect(mock.auditLog.create.mock.calls.map(([entry]) => entry.data.action))
      .toEqual(['CONTENT_PUBLISHED','CONTENT_WITHDRAWN'])
  })
  it('requires explicit settings and refuses connection overrides', () => {
    expect(parseEnvironment(profile).proxies).toEqual(['10.0.0.2'])
    for (const key of Object.keys(profile)) expect(() => parseEnvironment({ ...profile, [key]: undefined })).toThrow()
    for (const patch of [{ TRUST_PROXY: 'true' }, { TRUSTED_PROXY_IPS: '0.0.0.0/0' }, { PRELAUNCH_MODE: 'false' },
      { PRODUCTION_DB_HOST: 'elsewhere' }, { DATABASE_URL: profile.DATABASE_URL + '?sslmode=disable' },
      { MEDIA_STORAGE_DIR: 'frontend/dist' }, { DATABASE_URL: profile.DATABASE_URL.replace('ceynature_production','ceynature_auth_test_phase04b') }])
      expect(() => parseEnvironment({ ...profile, ...patch })).toThrow()
  })
  const probe = (peers = ['::ffff:127.0.0.1','127.0.0.1']) => {
    const app = express()
    applyPreviewSecurity(app, 10000, origin, peers)
    app.get('/api/test', (req, res) => res.send(req.ip))
    return request(app).get('/api/test').set('Host', host).set('X-Forwarded-Proto','https').set('X-Forwarded-For','192.0.2.1')
  }
  it('accepts only the trusted HTTPS peer and a single client', async () => {
    await probe().expect(200,'192.0.2.1').expect('Strict-Transport-Security', /max-age/)
    await probe([]).expect(400)
    await probe(['10.0.0.2']).expect(400)
    await probe().set('X-Forwarded-For','192.0.2.1, 192.0.2.2').expect(400)
    await probe().set('X-Forwarded-Proto','http').expect(400)
    await probe().set('Host','other.invalid').expect(400)
    await probe().set('Origin','https://other.invalid').expect(403)
  })
  it('limits individual editorial decisions to OWNER and strict approvals', () => {
    for (const role of ['EDITOR','ADMIN','OWNER'] as const) expect(hasPermission('publishContent', role)).toBe(role === 'OWNER')
    const target = { id: 'aa0a12dc-c16b-44ae-a86c-f7f998dbd993', kind: 'journal', slug: 'example', version: new Date().toISOString() }
    const approval = { ...target, action: 'PUBLISH', approvedFacts: true, approvedImageRights: true,
      informationalOnly: true, reviewId: 'REVIEW-1' }
    expect(decision.safeParse(approval).success).toBe(true)
    expect(decision.safeParse({ ...target, action: 'WITHDRAW' }).success).toBe(true)
    for (const input of [[approval], { ...approval, approvedImageRights: false }, { ...approval, version: null },
      { ...approval, ids: [] }, { ...target, action: 'PUBLISH' }]) expect(decision.safeParse(input).success).toBe(false)
    expect(eligibleText({ content: '/api/v1/admin/media/example' })).toBe(false)
  })
})
