import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import express from 'express'
import request from 'supertest'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from './generated/prisma/client.ts'
import { createApp } from './app.ts'
import { createAuthController } from './controllers/auth.controller.ts'
import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from './middleware/auth.middleware.ts'
import { createAuthRepository } from './repositories/auth.repository.ts'
import { createDashboardRepository } from './repositories/dashboard.repository.ts'
import { digestToken, idleTimeout } from './services/auth.service.ts'
import { hashPassword } from './services/password.ts'

const testUrl = process.env.AUTH_TEST_DATABASE_URL
const origin = 'http://localhost:5173'
const origins = new Set([origin])
const prefix = '/api/v1/auth/'

describe.skipIf(!testUrl)('authentication with isolated PostgreSQL', () => {
  let db: PrismaClient
  let repository: ReturnType<typeof createAuthRepository>
  let app: ReturnType<typeof createApp>
  let disposable = false
  let ownerEmail: string
  const editorEmail = 'editor@example.test'
  const disabledEmail = 'disabled@example.test'
  const password = randomBytes(32).toString('hex')
  const login = (email: string, supplied = password) => request(app).post(prefix + 'login')
    .set('Origin', origin).set('X-Auth-Intent', 'login').send({ email, password: supplied })
  const getCookie = (headers: Record<string, string | string[] | undefined>) => {
    const cookies = headers['set-cookie']
    if (!Array.isArray(cookies) || !cookies[0]) throw new Error('Expected a session cookie')
    return cookies[0]
  }

  beforeAll(async () => {
    const url = URL.parse(testUrl!)
    const allowedName = /^\/(?:ceynature_tours_test|ceynature_auth_test_[a-z0-9_]+)$/
    if (!url || !['postgres:', 'postgresql:'].includes(url.protocol)
      || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || !allowedName.test(url.pathname) || url.search || url.hash) {
      throw new Error('An isolated local auth test database URL without query parameters or a fragment is required')
    }
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) })
    const [target] = await db.$queryRaw<[{ database: string; schema: string }]>`
      SELECT current_database() AS database, current_schema() AS schema
    `
    if (target.database !== url.pathname.slice(1) || target.schema !== 'public') {
      throw new Error('The connected database and public schema must match the isolated test target')
    }
    if ((await Promise.all([db.user.count(), db.session.count(), db.auditLog.count()])).some(Boolean)) {
      throw new Error('Authentication test tables must be empty')
    }
    disposable = true
    repository = createAuthRepository(() => db)
    app = createApp(repository, origins, true)
    const passwordHash = await hashPassword(password)
    await db.user.createMany({ data: [
      { name: 'Test editor', email: editorEmail, passwordHash, role: 'EDITOR' },
      { name: 'Disabled fixture', email: disabledEmail, passwordHash, role: 'ADMIN', status: 'DISABLED' },
    ] })
  })

  afterAll(async () => {
    if (!db) return
    try {
      if (disposable) await db.$transaction([db.auditLog.deleteMany(), db.session.deleteMany(), db.user.deleteMany()])
    } finally {
      await db.$disconnect()
    }
  })

  it('serializes concurrent first-owner bootstrap and rejects retries', async () => {
    const passwordHash = await hashPassword(password)
    const emails = ['owner-one@example.test', 'owner-two@example.test']
    const results = await Promise.all(emails.map(email => repository.bootstrap({ email, name: 'Test owner', passwordHash })))
    expect(results.filter(Boolean)).toHaveLength(1)
    ownerEmail = emails[results.indexOf(true)]
    expect(await repository.bootstrap({ email: 'owner-three@example.test', name: 'Test owner', passwordHash })).toBe(false)
    expect(await db.auditLog.count({ where: { action: 'OWNER_BOOTSTRAPPED' } })).toBe(1)
  })

  it('returns the same generic failure for disabled, unknown and incorrect credentials', async () => {
    const responses = await Promise.all([login(disabledEmail), login('unknown@example.test'), login(editorEmail, 'wrong')])
    expect(responses.map(response => response.status)).toEqual([401, 401, 401])
    expect(responses.every(response => JSON.stringify(response.body) === JSON.stringify(responses[0].body))).toBe(true)
    expect(await db.auditLog.count({ where: { action: 'LOGIN_FAILURE', actorId: null } })).toBe(3)
  })

  it('issues digest-only sessions, rotates a previous session, and returns safe profile fields', async () => {
    const first = await login(' EDITOR@EXAMPLE.TEST ').expect(200)
    const cookie = getCookie(first.headers)
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/Path=\//i)
    expect(cookie).toMatch(/SameSite=Lax/i)
    expect(cookie).not.toMatch(/Domain=|Secure/i)
    expect(first.headers['cache-control']).toBe('no-store')
    const pair = cookie.split(';')[0]
    const token = pair.split('=')[1]
    expect(Buffer.from(token, 'base64url')).toHaveLength(32)
    const session = await db.session.findUniqueOrThrow({ where: { tokenHash: digestToken(token) }, include: { user: true } })
    expect(session.user.lastLoginAt).toEqual(session.createdAt)
    expect(session.expiresAt.getTime() - session.createdAt.getTime()).toBe(43_200_000)
    expect(Object.keys(first.body.data).sort()).toEqual(['email', 'id', 'name', 'role'])
    const me = await request(app).get(prefix + 'me').set('Cookie', pair).expect(200)
    expect(me.body.data).toEqual(first.body.data)
    const next = await login(editorEmail).set('Cookie', pair).expect(200)
    expect(getCookie(next.headers).split(';')[0]).not.toBe(pair)
    await request(app).get(prefix + 'me').set('Cookie', pair).expect(401)
  })

  it('rejects missing, revoked, absolute-expired, idle-expired and disabled sessions', async () => {
    await request(app).get(prefix + 'me').expect(401)
    const loggedIn = await login(ownerEmail).expect(200)
    const cookie = getCookie(loggedIn.headers).split(';')[0]
    const where = { tokenHash: digestToken(cookie.split('=')[1]) }
    const session = await db.session.findUniqueOrThrow({ where })
    const check = () => request(app).get(prefix + 'me').set('Cookie', cookie).expect(401)
    await db.session.update({ where, data: { revokedAt: new Date() } })
    await check()
    await db.session.update({ where, data: { revokedAt: null, expiresAt: new Date(0) } })
    await check()
    await db.session.update({ where, data: { expiresAt: session.expiresAt, lastActivityAt: new Date(Date.now() - idleTimeout) } })
    await check()
    await db.session.update({ where, data: { lastActivityAt: new Date(Date.now() - 120_000) } })
    await request(app).get(prefix + 'me').set('Cookie', cookie).expect(200)
    const touched = await db.session.findUniqueOrThrow({ where })
    expect(touched.lastActivityAt!.getTime()).toBeGreaterThan(Date.now() - 60_000)
    await db.user.update({ where: { email: ownerEmail }, data: { status: 'DISABLED' } })
    try { await check() } finally {
      await db.user.update({ where: { email: ownerEmail }, data: { status: 'ACTIVE' } })
    }
  })

  it('restricts credentialed CORS, requires login intent and caps body size', async () => {
    const preflight = (source: string) => request(app).options(prefix + 'login')
      .set('Origin', source).set('Access-Control-Request-Method', 'POST')
    const allowed = await preflight(origin).expect(204)
    expect(allowed.headers['access-control-allow-origin']).toBe(origin)
    expect(allowed.headers['access-control-allow-credentials']).toBe('true')
    expect((await preflight('https://untrusted.example')).headers['access-control-allow-origin']).toBeUndefined()
    await login(editorEmail).set('Origin', 'https://untrusted.example').expect(403)
    await login(editorEmail).unset('Origin').expect(403)
    await login(editorEmail).unset('X-Auth-Intent').expect(403)
    await login(editorEmail, 'x'.repeat(5000)).expect(413)
  })

  it('requires session-bound CSRF, revokes on logout and handles repeated logout', async () => {
    const first = await login(ownerEmail).expect(200)
    const second = await login(editorEmail).expect(200)
    const cookie = getCookie(first.headers).split(';')[0]
    const editorCookie = getCookie(second.headers).split(';')[0]
    const csrf = async (pair: string) => (await request(app).get(prefix + 'csrf').set('Cookie', pair).expect(200)).body.data.token as string
    const ownerToken = await csrf(cookie)
    expect(ownerToken).not.toBe(cookie.split('=')[1])
    const logout = () => request(app).post(prefix + 'logout').set('Origin', origin).set('Cookie', cookie)
    await logout().expect(403)
    await logout().set('X-CSRF-Token', await csrf(editorCookie)).expect(403)
    const result = await logout().set('X-CSRF-Token', ownerToken).expect(200)
    expect(getCookie(result.headers)).toMatch(/ceynature_session=;.*HttpOnly.*SameSite=Lax/i)
    await request(app).get(prefix + 'me').set('Cookie', cookie).expect(401)
    await logout().expect(200)
    expect(await db.auditLog.count({ where: { action: 'LOGOUT' } })).toBe(1)
  })

  it('enforces an OWNER permission and CSRF on a protected write', async () => {
    const guarded = express()
    const controller = createAuthController(repository, true)
    guarded.post('/fixture', requireTrustedOrigin(origins), requireAuthentication(controller.authenticate),
      requireSessionCsrf, requirePermission('manageUsers', repository), (_req, res) => { res.sendStatus(204) })
    await request(guarded).post('/fixture').set('Origin', origin).expect(401)
    for (const [email, status] of [[ownerEmail, 204], [editorEmail, 403]] as const) {
      // Use a fresh API instance to isolate this permission check from the rate-limit tests.
      const fresh = createApp(repository, origins, true)
      const response = await request(fresh).post(prefix + 'login').set('Origin', origin)
        .set('X-Auth-Intent', 'login').send({ email, password }).expect(200)
      const cookie = getCookie(response.headers).split(';')[0]
      const csrf = await request(fresh).get(prefix + 'csrf').set('Cookie', cookie).expect(200)
      await request(guarded).post('/fixture').set('Origin', origin).set('Cookie', cookie).expect(403)
      await request(guarded).post('/fixture').set('Origin', origin).set('Cookie', cookie)
        .set('X-CSRF-Token', csrf.body.data.token).expect(status)
    }
    expect(await db.auditLog.count({ where: { action: 'ACCESS_DENIED' } })).toBe(1)
  })

  it('issues Secure host-only cookies when HTTPS is required', async () => {
    const https = 'https://admin.example.test'
    const secureApp = createApp(repository, new Set([https]), false)
    const response = await request(secureApp).post(prefix + 'login').set('Origin', https)
      .set('X-Auth-Intent', 'login').send({ email: ownerEmail, password }).expect(200)
    expect(getCookie(response.headers)).toMatch(/^__Host-ceynature_session=.*; Path=\/;.*HttpOnly; Secure; SameSite=Lax/i)
  })

  it('throttles by normalized account with Retry-After', async () => {
    for (let index = 0; index < 5; index++) await login('rate@example.test').expect(401)
    const result = await login(' RATE@EXAMPLE.TEST ').expect(429)
    expect(Number(result.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('protects the dashboard from anonymous, invalid, expired, disabled and revoked sessions', async () => {
    const dashboard = createApp(repository, origins, true, createDashboardRepository(() => db))
    const path = '/api/v1/admin/dashboard'
    await request(dashboard).get(path).expect('Cache-Control', 'private, no-store').expect(401)
    const invalid = randomBytes(32).toString('base64url')
    await request(dashboard).get(path).set('Cookie', 'ceynature_session=' + invalid).expect(401)
    const loggedIn = await request(dashboard).post(prefix + 'login')
      .set('Origin', origin).set('X-Auth-Intent', 'login').send({ email: ownerEmail, password }).expect(200)
    const cookie = getCookie(loggedIn.headers).split(';')[0]
    const where = { tokenHash: digestToken(cookie.split('=')[1]) }
    const session = await db.session.findUniqueOrThrow({ where })
    const denied = () => request(dashboard).get(path).set('Cookie', cookie).expect(401)
    await db.session.update({ where, data: { expiresAt: new Date(0) } })
    await denied()
    await db.session.update({ where, data: { expiresAt: session.expiresAt } })
    await db.user.update({ where: { email: ownerEmail }, data: { status: 'DISABLED' } })
    try { await denied() } finally {
      await db.user.update({ where: { email: ownerEmail }, data: { status: 'ACTIVE' } })
    }
    await db.session.update({ where, data: { revokedAt: new Date() } })
    await denied()
  })

  it('returns live publication totals and bounded safe activity only to the owner', async () => {
    const dashboard = createApp(repository, origins, true, createDashboardRepository(() => db))
    const slug = 'dashboard-fixture-' + randomBytes(8).toString('hex')
    const posts = (['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const).map(publicationStatus => ({
      slug: slug + '-' + publicationStatus.toLowerCase(), title: 'Synthetic journal', excerpt: 'Fixture',
      content: 'Fixture', category: 'Fixture', publicationStatus,
    }))
    const journal = await db.blogPost.groupBy({ by: ['publicationStatus'], _count: { _all: true } })
    await db.blogPost.createMany({ data: posts })
    try {
      await db.auditLog.createMany({ data: [
        ...Array.from({ length: 11 }, (_, index) => ({
          action: 'LOGIN_SUCCESS', entityType: 'Authentication', createdAt: new Date(Date.UTC(2026, 0, 1, 0, index)),
          changeMetadata: { testOnly: 'redact this fixture' },
        })),
        { action: 'UNRECOGNIZED_FIXTURE', entityType: 'Authentication', createdAt: new Date(Date.UTC(2030, 0, 1)) },
      ] })
      const loadDashboard = async (email: string) => {
        const loginResponse = await request(dashboard).post(prefix + 'login')
          .set('Origin', origin).set('X-Auth-Intent', 'login').send({ email, password }).expect(200)
        return request(dashboard).get('/api/v1/admin/dashboard')
          .set('Cookie', getCookie(loginResponse.headers).split(';')[0])
          .expect('Cache-Control', 'private, no-store').expect(200)
      }
      const owner = (await loadDashboard(ownerEmail)).body.data
      expect(owner.permissions.canViewAuditActivity).toBe(true)
      expect(owner.system.database).toBe('connected')
      expect(owner.content.journalPosts).toEqual({
        total: journal.reduce((total, row) => total + row._count._all, 3),
        draft: 1 + (journal.find(row => row.publicationStatus === 'DRAFT')?._count._all ?? 0),
        published: 1 + (journal.find(row => row.publicationStatus === 'PUBLISHED')?._count._all ?? 0),
        archived: 1 + (journal.find(row => row.publicationStatus === 'ARCHIVED')?._count._all ?? 0),
      })
      expect(owner.content.tours.total).toBe(await db.tour.count())
      expect(owner.content.destinations.total).toBe(await db.destination.count())
      expect(owner.content.experiences.total).toBe(await db.experience.count())
      expect(owner.recentActivity).toHaveLength(10)
      expect(owner.recentActivity.every((item: object) => Object.keys(item).sort().join(',') === 'label,timestamp')).toBe(true)
      const timestamps = owner.recentActivity.map((item: { timestamp: string }) => item.timestamp)
      expect(timestamps).toEqual([...timestamps].sort().reverse())
      expect(timestamps).not.toContain(new Date(Date.UTC(2030, 0, 1)).toISOString())
      for (const role of ['EDITOR', 'ADMIN'] as const) {
        await db.user.update({ where: { email: editorEmail }, data: { role } })
        const permitted = (await loadDashboard(editorEmail)).body.data
        expect(permitted.permissions.canViewAuditActivity).toBe(false)
        expect(permitted).not.toHaveProperty('recentActivity')
        expect(permitted.content).toEqual(owner.content)
      }
    } finally {
      await db.blogPost.deleteMany({ where: { slug: { in: posts.map(post => post.slug) } } })
    }
  })
})
