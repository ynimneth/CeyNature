import { copyFile, mkdtemp, readFile, readdir, rmdir, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { createMediaService } from './services/admin-media.service.ts'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createHash, randomBytes } from 'node:crypto'
import express from 'express'
import request from 'supertest'
import { PrismaPg } from '@prisma/adapter-pg'
import { env } from './config/env.ts'
import { changePublication, decision } from './services/publication.ts'
import { ledgerQuery, verifyLedger } from './config/ledger.ts'
import { Prisma, PrismaClient } from './generated/prisma/client.ts'
import { createApp } from './app.ts'
import { createAuthController } from './controllers/auth.controller.ts'
import { requireAuthentication, requirePermission, requireSessionCsrf, requireTrustedOrigin } from './middleware/auth.middleware.ts'
import { createAuthRepository } from './repositories/auth.repository.ts'
import { createDashboardRepository } from './repositories/dashboard.repository.ts'
import { createAdminTourRepository } from './repositories/admin-tour.repository.ts'
import { createContentRepository } from './repositories/admin-content.repository.ts'
import { digestToken, idleTimeout } from './services/auth.service.ts'
import { createAdminAccountService } from './services/admin-account.service.ts'
import { hashPassword } from './services/password.ts'

const testUrl = process.env.AUTH_TEST_DATABASE_URL
const origin = 'http://localhost:5173'
const origins = new Set([origin])
const prefix = '/api/v1/auth/'

describe.skipIf(!testUrl)('authentication with isolated PostgreSQL', () => {
  let db: PrismaClient
  let repository: ReturnType<typeof createAuthRepository>
  let app: ReturnType<typeof createApp>
  let activationApp: ReturnType<typeof createApp>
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
    if (env.DATABASE_URL !== testUrl || !env.PRELAUNCH_MODE || process.env.DATABASE_URL !== testUrl) throw new Error('Matching isolated database configuration required')
    const url = URL.parse(testUrl!)
    const allowedName = /^\/ceynature_disposable_v1$/
    if (process.env.NODE_ENV !== 'test' || process.env.CONFIRM_DISPOSABLE !== 'ceynature_disposable_v1' ||
      !url || url.username !== 'ceynature_disposable_runner' || !url.password || !['postgres:', 'postgresql:'].includes(url.protocol)
      || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
      || !allowedName.test(url.pathname) || url.search || url.hash) {
      throw new Error('An isolated local auth test database URL without query parameters or a fragment is required')
    }
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href, async onConnect(client) {
      const check = await client.query(`SELECT (current_database()='ceynature_disposable_v1'
        AND current_schema()='public' AND current_user='ceynature_disposable_runner'
        AND session_user=current_user AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
        AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
        AND NOT has_schema_privilege('public','CREATE')
        AND NOT has_table_privilege('public._prisma_migrations','INSERT,UPDATE,DELETE,TRUNCATE')
        AND NOT EXISTS (SELECT FROM pg_tables WHERE schemaname='public' AND tableowner=current_user)
        AND (inet_server_addr() <<= inet '127.0.0.0/8' OR inet_server_addr() = inet '::1'))
        AS approved FROM pg_roles r WHERE rolname=current_user`)
      if (check.rows[0]?.approved !== true) throw new Error('Invalid disposable identity')
      verifyLedger((await client.query(ledgerQuery)).rows)
    } }) })
    for (const model of Object.values(Prisma.ModelName)) {
      const rows = await db.$queryRaw<unknown[]>(Prisma.sql`SELECT 1 FROM ${Prisma.raw('public."' + model + '"')} LIMIT 1`)
      if (rows.length) throw new Error('Disposable target must be empty')
    }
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
    activationApp = createApp(repository, origins, true, undefined, undefined, undefined, createAdminAccountService(() => db))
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
      content: 'Fixture', category: 'Fixture', coverImage: 'private-fixture-key', publicationStatus,
    }))
    const journal = await db.blogPost.groupBy({ by: ['publicationStatus'], _count: { _all: true } })
    await db.blogPost.createMany({ data: posts })
    try {
      // These fixtures have no creation audit events. Public API uses DATABASE_URL.
      const listing = await request(dashboard).get('/api/v1/blog').query({ search: 'Synthetic journal' }).expect(200)
      expect(listing.body.data.map((item: { slug: string }) => item.slug)).toEqual([slug + '-published'])
      expect(listing.body.meta.total).toBe(1)
      expect(JSON.stringify(listing.body)).not.toContain('private-fixture-key')
      for (const post of posts) {
        const response = await request(dashboard).get('/api/v1/blog/' + post.slug)
          .expect(post.publicationStatus === 'PUBLISHED' ? 200 : 404)
        if (post.publicationStatus === 'PUBLISHED') expect(response.body.data.slug).toBe(post.slug)
        expect(JSON.stringify(response.body)).not.toContain('private-fixture-key')
      }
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

  it('enforces tour access, CSRF and session state on the administrative endpoints', async () => {
    const tours = createApp(repository, origins, true, createDashboardRepository(() => db), createAdminTourRepository(() => db))
    const path = '/api/v1/admin/tours'
    await request(tours).get(path).expect('Cache-Control', 'private, no-store').expect(401)
    await request(tours).post(path).expect(401)
    await request(tours).get(path).set('Cookie', 'ceynature_session=' + randomBytes(32).toString('base64url')).expect(401)
    const login = await request(tours).post(prefix + 'login').set('Origin', origin)
      .set('X-Auth-Intent', 'login').send({ email: ownerEmail, password }).expect(200)
    const cookie = getCookie(login.headers).split(';')[0]
    await request(tours).post(path).set('Cookie', cookie).set('Origin', origin).send({}).expect(403)
    await request(tours).post(path).set('Cookie', cookie).set('Origin', origin).set('X-CSRF-Token', 'invalid').send({}).expect(403)
    const where = { tokenHash: digestToken(cookie.split('=')[1]) }
    const session = await db.session.findUniqueOrThrow({ where })
    await db.session.update({ where, data: { expiresAt: new Date(0) } })
    await request(tours).get(path).set('Cookie', cookie).expect(401)
    await db.session.update({ where, data: { expiresAt: session.expiresAt, revokedAt: new Date() } })
    await request(tours).get(path).set('Cookie', cookie).expect(401)
    await request(tours).post(prefix + 'login').set('Origin', origin)
      .set('X-Auth-Intent', 'login').send({ email: disabledEmail, password }).expect(401)
  })

  it('manages drafts and their itineraries atomically while preserving identities and role boundaries', async () => {
    const tours = createApp(repository, origins, true, createDashboardRepository(() => db), createAdminTourRepository(() => db))
    const path = '/api/v1/admin/tours'
    const suffix = randomBytes(6).toString('hex')
    const slug = 'synthetic-tour-' + suffix
    const otherSlug = slug + '-other'
    const destinationSlug = slug + '-destination'
    const fields = { title: 'Synthetic itinerary', category: 'Test fixture', travelStyle: 'Local',
      shortDescription: 'Synthetic fixture', detailedDescription: 'Isolated test fixture',
      durationDays: 3, durationNights: 2, highlights: ['Sample highlight'], inclusions: [], exclusions: [] }
    const signedIn = async (email: string) => {
      const login = await request(tours).post(prefix + 'login').set('Origin', origin)
        .set('X-Auth-Intent', 'login').send({ email, password }).expect(200)
      const cookie = getCookie(login.headers).split(';')[0]
      const csrf = (await request(tours).get(prefix + 'csrf').set('Cookie', cookie).expect(200)).body.data.token as string
      return {
        get: (target: string) => request(tours).get(target).set('Cookie', cookie),
        write: (method: 'post' | 'patch' | 'put', target: string, body: object) => request(tours)[method](target)
          .set('Cookie', cookie).set('Origin', origin).set('X-CSRF-Token', csrf).send(body),
      }
    }
    const owner = await signedIn(ownerEmail)
    await db.user.update({ where: { email: editorEmail }, data: { role: 'EDITOR' } })
    const editor = await signedIn(editorEmail)
    const before = (await owner.get('/api/v1/admin/dashboard').expect(200)).body.data.content.tours
    try {
      await editor.write('post', path, { ...fields, slug, code: suffix, publicationStatus: 'PUBLISHED' }).expect(400)
      await editor.write('post', path, { ...fields, slug, code: suffix, durationNights: 0 }).expect(400)
      const first = (await editor.write('post', path, { ...fields, slug, code: suffix }).expect(201)).body.data
      const target = path + '/' + first.id
      expect(first.publicationStatus).toBe('DRAFT')
      await editor.write('post', path, { ...fields, slug, code: suffix + '-D' }).expect(409)
      await editor.get(path + '?sort=secret').expect(400)
      await editor.get(path + '?limit=101').expect(400)
      const results = await editor.get(path + '?limit=1&status=DRAFT&search=' + suffix.toUpperCase()).expect(200)
      expect(results.body.meta.total).toBe(1)
      expect(results.body.data[0].id).toBe(first.id)
      await request(tours).get(target + '/preview').expect(401)
      const preview = await editor.get(target + '/preview').expect('Cache-Control', 'private, no-store').expect(200)
      expect(preview.body.data).not.toHaveProperty('passwordHash')
      expect(preview.body.data).not.toHaveProperty('auditLogs')
      await editor.write('patch', target, { ...fields, version: first.updatedAt, slug: 'changed' }).expect(400)
      const edited = (await editor.write('patch', target, { ...fields, title: 'Updated synthetic tour', version: first.updatedAt }).expect(200)).body.data
      expect(edited.slug).toBe(slug)
      expect(edited.code).toBe(suffix.toUpperCase())
      await editor.write('patch', target, { ...fields, version: first.updatedAt }).expect(409)
      const destination = await db.destination.create({ data: {
        slug: destinationSlug, name: 'Synthetic destination ' + suffix, region: 'Test', shortDescription: 'Fixture',
        detailedDescription: 'Fixture', attractions: [], travelSeason: 'Fixture', imageReferences: [],
      } })
      expect((await editor.get(path + '/destination-options?search=' + suffix).expect(200)).body.data).toContainEqual({ id: destination.id, name: destination.name })
      const day = { title: 'First day', description: 'Synthetic plan', destinationId: destination.id, activities: ['A'], illustrativeAccommodation: null }
      const added = (await editor.write('put', target + '/itinerary', { version: edited.updatedAt, days: [day, { ...day, title: 'Second day' }], removedIds: [] }).expect(200)).body.data
      const [one, two] = added.itineraryDays
      const item = (id: string, title: string) => ({ ...day, id, title })
      const foreign = await db.tour.create({ data: { ...fields, slug: otherSlug, code: suffix + '-OTHER', galleryImages: [], featured: false,
        itineraryDays: { create: { ...day, dayNumber: 1, sortOrder: 1 } } }, include: { itineraryDays: true } })
      const save = (days: object[], removedIds: string[] = []) => editor.write('put', target + '/itinerary', { version: added.updatedAt, days, removedIds })
      const auditBefore = await db.auditLog.count({ where: { entityId: first.id } })
      await save([item(one.id, 'Duplicate'), item(one.id, 'Duplicate')]).expect(400)
      await save([item(one.id, 'Missing')]).expect(400)
      await save([item(one.id, 'First'), item(foreign.itineraryDays[0].id, 'Foreign')]).expect(400)
      await save([{ ...item(one.id, 'Invalid'), dayNumber: 0 }, item(two.id, 'Second')]).expect(400)
      await save([{ ...item(one.id, 'Invalid'), destinationId: randomBytes(16).toString('hex') }, item(two.id, 'Second')]).expect(400)
      expect(await db.auditLog.count({ where: { entityId: first.id } })).toBe(auditBefore)
      expect((await editor.get(target).expect(200)).body.data.updatedAt).toBe(added.updatedAt)
      await db.destination.update({ where: { id: destination.id }, data: { publicationStatus: 'ARCHIVED' } })
      await save([item(one.id, 'First'), item(two.id, 'Second'), day]).expect(400)
      const candidates = await Promise.all([save([item(two.id, 'Moved second'), item(one.id, 'First day')]), save([item(two.id, 'Moved second'), item(one.id, 'First day')])])
      expect(candidates.map(result => result.status).sort()).toEqual([200, 409])
      const moved = candidates.find(result => result.status === 200)!.body.data
      expect(moved.itineraryDays.map((row: { id: string; dayNumber: number }) => [row.id, row.dayNumber])).toEqual([[two.id, 1], [one.id, 2]])
      const removed = (await editor.write('put', target + '/itinerary', { version: moved.updatedAt,
        days: [item(one.id, 'First day')], removedIds: [two.id] }).expect(200)).body.data
      expect(removed.itineraryDays[0].id).toBe(one.id)
      expect(removed.itineraryDays[0].destinationId).toBe(destination.id)
      expect(await db.itineraryDay.count({ where: { tourId: foreign.id } })).toBe(1)
      await editor.write('post', target + '/archive', { version: removed.updatedAt }).expect(403)
      await db.user.update({ where: { email: editorEmail }, data: { role: 'ADMIN' } })
      await editor.write('post', target + '/archive', { version: removed.updatedAt }).expect(403)
      const archived = (await owner.write('post', target + '/archive', { version: removed.updatedAt }).expect(200)).body.data
      expect(archived.publicationStatus).toBe('ARCHIVED')
      expect(archived.itineraryDays[0].id).toBe(one.id)
      await editor.write('post', target + '/restore', { version: archived.updatedAt }).expect(403)
      await editor.write('patch', target, { ...fields, version: archived.updatedAt }).expect(409)
      await owner.write('post', target + '/archive', { version: archived.updatedAt }).expect(409)
      await request(tours).get('/api/v1/tours/' + slug).expect(404)
      const restored = (await owner.write('post', target + '/restore', { version: archived.updatedAt }).expect(200)).body.data
      expect(restored.publicationStatus).toBe('DRAFT')
      await request(tours).get('/api/v1/tours/' + slug).expect(404)
      const publicList = await request(tours).get('/api/v1/tours?search=' + encodeURIComponent('Updated synthetic tour')).expect(200)
      expect(publicList.body.data.some((record: { id: string }) => record.id === first.id)).toBe(false)
      const dashboard = (await owner.get('/api/v1/admin/dashboard').expect(200)).body.data
      expect(dashboard.content.tours.total).toBe(before.total + 2)
      expect(dashboard.content.tours.draft).toBe(before.draft + 2)
      expect(dashboard.recentActivity.some((event: { label: string }) => event.label === 'Tour restored to draft')).toBe(true)
      expect((await editor.get('/api/v1/admin/dashboard').expect(200)).body.data).not.toHaveProperty('recentActivity')
    } finally {
      await db.tour.deleteMany({ where: { slug: { in: [slug, otherSlug] } } })
      await db.destination.deleteMany({ where: { slug: destinationSlug } })
    }
  })
  for (const [kind, publicPath, fields] of [
    ['destinations', 'destinations', { name: 'Synthetic destination', region: 'Fixture', shortDescription: 'Fixture short', detailedDescription: 'Fixture body', travelSeason: 'Fixture', attractions: ['One'] }],
    ['experiences', 'experiences', { title: 'Synthetic experience', category: 'Fixture', shortDescription: 'Fixture short', detailedDescription: 'Fixture body' }],
    ['journal', 'blog', { title: 'Synthetic article', category: 'Fixture', excerpt: 'Fixture short', content: '<script>fixture</script>\n\nSecond paragraph', seoTitle: null, seoDescription: null }],
  ] as const) {
    it('protects and manages ' + kind + ' with private previews, lifecycle checks and atomic audit', async () => {
      const fixtureApp = createApp(repository, origins, true, createDashboardRepository(() => db), createAdminTourRepository(() => db),
        kind => createContentRepository(kind, () => db))
      const path = '/api/v1/admin/' + kind
      const slug = 'phase04e-fixture-' + randomBytes(6).toString('hex')
      const loginRole = async (email: string) => {
        const login = await request(fixtureApp).post(prefix + 'login').set('Origin', origin)
          .set('X-Auth-Intent', 'login').send({ email, password }).expect(200)
        const cookie = getCookie(login.headers).split(';')[0]
        const csrf = (await request(fixtureApp).get(prefix + 'csrf').set('Cookie', cookie).expect(200)).body.data.token as string
        return { cookie, get: (target: string) => request(fixtureApp).get(target).set('Cookie', cookie),
          mutate: (method: 'post' | 'patch', target: string, data: object) => request(fixtureApp)[method](target)
            .set('Cookie', cookie).set('Origin', origin).set('X-CSRF-Token', csrf).send(data) }
      }
      const owner = await loginRole(ownerEmail)
      await db.user.update({ where: { email: editorEmail }, data: { role: 'EDITOR' } })
      const editor = await loginRole(editorEmail)
      const label = kind === 'destinations' ? 'name' : 'title'
      const find = () => kind === 'destinations' ? db.destination.findUnique({ where: { slug } })
        : kind === 'experiences' ? db.experience.findUnique({ where: { slug } }) : db.blogPost.findUnique({ where: { slug } })
      await request(fixtureApp).get(path).expect('Cache-Control', 'private, no-store').expect(401)
      await request(fixtureApp).get(path).set('Cookie', 'ceynature_session=' + randomBytes(32).toString('base64url')).expect(401)
      const bad = (source: string, csrf?: string) => {
        const req = request(fixtureApp).post(path).set('Cookie', editor.cookie).set('Origin', source)
        return csrf ? req.set('X-CSRF-Token', csrf) : req
      }
      await bad(origin).send({}).expect(403)
      await bad(origin, 'wrong').send({}).expect(403)
      await editor.mutate('post', path, { ...fields, slug }).set('Origin', 'https://untrusted.example').expect(403)
      await editor.mutate('post', path, { ...fields, slug, publicationStatus: 'PUBLISHED' }).expect(400)
      await editor.mutate('post', path, { ...fields, slug: 'invalid slug' }).expect(400)
      if (kind === 'journal') await editor.mutate('post', path, { ...fields, slug, content: 'x'.repeat(40001) }).expect(400)
      if (kind === 'journal') await editor.mutate('post', path, { ...fields, slug, coverImage: 'javascript:fixture' }).expect(400)
      if (kind === 'experiences') await editor.mutate('post', path, { ...fields, slug, destinationId: 'fake' }).expect(400)
      try {
        const created = (await editor.mutate('post', path, { ...fields, slug }).expect(201)).body.data
        const target = path + '/' + created.id
        const publicDetail = '/api/v1/' + publicPath + '/' + slug
        expect(created.publicationStatus).toBe('DRAFT')
        if (kind === 'journal') {
          expect(created.publishedAt).toBeNull()
          expect(created.content).toBe('content' in fields ? fields.content : '')
        }
        await editor.mutate('post', path, { ...fields, slug }).expect(409)
        await editor.get(path + '?limit=101').expect(400)
        await editor.get(path + '?sort=invalid').expect(400)
        const list = await editor.get(path + '?limit=1&status=DRAFT&category=fixture&search=' + slug.toUpperCase()).expect(200)
        expect(list.body.meta.total).toBe(1)
        expect(list.body.data[0].id).toBe(created.id)
        await request(fixtureApp).get(target + '/preview').expect(401)
        await request(fixtureApp).get(publicDetail).expect(404)
        const visible = await request(fixtureApp).get('/api/v1/' + publicPath + '?search=Synthetic').expect(200)
        expect(visible.body.data.some((item: { slug: string }) => item.slug === slug)).toBe(false)
        const preview = await editor.get(target + '/preview').expect('Cache-Control', 'private, no-store').expect('X-Robots-Tag', 'noindex, nofollow').expect(200)
        expect(preview.body.data.slug).toBe(slug)
        await editor.mutate('patch', target, { version: created.updatedAt, slug: 'protected' }).expect(400)
        await owner.mutate('patch', target, { version: created.updatedAt, publicationStatus: 'PUBLISHED' }).expect(400)
        const saved = (await editor.mutate('patch', target, { version: created.updatedAt, [label]: 'Edited fixture' }).expect(200)).body.data
        expect(saved.slug).toBe(slug)
        await editor.mutate('patch', target, { version: created.updatedAt, [label]: 'Stale' }).expect(409)
        await editor.mutate('post', target + '/archive', { version: saved.updatedAt }).expect(403)
        await db.user.update({ where: { email: editorEmail }, data: { role: 'ADMIN' } })
        const admin = editor
        const updated = (await admin.mutate('patch', target, { version: saved.updatedAt, [label]: 'Admin fixture' }).expect(200)).body.data
        await admin.mutate('post', target + '/archive', { version: updated.updatedAt }).expect(403)
        if (kind === 'destinations') {
          const linked = await db.tour.create({ data: { slug, code: slug, title: 'Fixture tour', shortDescription: 'Fixture', detailedDescription:'Fixture',
            durationDays: 1, durationNights: 0, category:'Fixture', travelStyle:'Fixture', galleryImages: [], highlights: [], inclusions: [], exclusions: [],
            itineraryDays:{create:{title:'Fixture',description:'Fixture',dayNumber:1,sortOrder:1,activities:[],destinationId:created.id}} } })
          await request(fixtureApp).get('/api/v1/tours/' + slug).expect(404)
          await db.tour.update({ where: { id: linked.id }, data: { publicationStatus: 'PUBLISHED' } })
          // A published parent cannot expose an unpublished destination through day text.
          await request(fixtureApp).get('/api/v1/tours/' + slug).expect(404)
          const listing = await request(fixtureApp).get('/api/v1/tours?search=Fixture').expect(200)
          expect(listing.body.meta.total).toBe(0)
          const viaFilter = await request(fixtureApp).get('/api/v1/tours?destination=Admin%20fixture').expect(200)
          expect(viaFilter.body.data.some((item: { slug: string }) => item.slug === slug)).toBe(false)
          await owner.mutate('post', target + '/archive', { version: updated.updatedAt }).expect(409)
          expect((await find())?.updatedAt.toISOString()).toBe(updated.updatedAt)
          expect(await db.itineraryDay.count({ where: { tourId: linked.id, destinationId: created.id } })).toBe(1)
          await db.tour.delete({ where: { id: linked.id } })
        }
        const archived = (await owner.mutate('post', target + '/archive', { version: updated.updatedAt }).expect(200)).body.data
        expect(archived.publicationStatus).toBe('ARCHIVED')
        await admin.mutate('post', target + '/restore', { version: archived.updatedAt }).expect(403)
        await admin.mutate('patch', target, { version: archived.updatedAt, [label]: 'Archived' }).expect(409)
        const restored = (await owner.mutate('post', target + '/restore', { version: archived.updatedAt }).expect(200)).body.data
        expect(restored.publicationStatus).toBe('DRAFT')
        await request(fixtureApp).get(publicDetail).expect(404)
        const audit = await db.auditLog.findMany({where:{entityId:created.id},select:{action:true,changeMetadata:true}})
        expect(audit).toHaveLength(5)
        expect(audit.every(event=>event.changeMetadata===null)).toBe(true)
        const dashboard = (await owner.get('/api/v1/admin/dashboard').expect(200)).body.data
        const counter = kind === 'journal' ? 'journalPosts' : kind
        const drafts = kind === 'destinations' ? await db.destination.count({where:{publicationStatus:'DRAFT'}})
          : kind === 'experiences' ? await db.experience.count({where:{publicationStatus:'DRAFT'}})
          : await db.blogPost.count({where:{publicationStatus:'DRAFT'}})
        expect(dashboard.content[counter].draft).toBe(drafts)
        expect(dashboard.recentActivity.some((event: { label: string }) => event.label.endsWith('restored to draft'))).toBe(true)
        expect((await admin.get('/api/v1/admin/dashboard').expect(200)).body.data).not.toHaveProperty('recentActivity')
        const where = { tokenHash: digestToken(editor.cookie.split('=')[1]) }
        await db.session.update({where,data:{expiresAt:new Date(0)}})
        await editor.get(path).expect(401)
        await db.session.update({where,data:{expiresAt:new Date(Date.now()+60_000),revokedAt:new Date()}})
        await editor.get(path).expect(401)
      } finally {
        await db.tour.deleteMany({where:{slug}})
        if (kind === 'destinations') await db.destination.deleteMany({where:{slug}})
        if (kind === 'experiences') await db.experience.deleteMany({where:{slug}})
        if (kind === 'journal') await db.blogPost.deleteMany({where:{slug}})
      }
    })
  }

  it('enforces pending setup and consumes one active credential under concurrent redemption', async () => {
    const accounts=createAdminAccountService(()=>db)
    const owner=await db.user.findUniqueOrThrow({where:{email:ownerEmail}})
    const email='activation-'+randomBytes(6).toString('hex')+'@example.test'
    const user=await accounts.create(owner.id,{email,name:'Activation fixture',role:'EDITOR'})
    const activate=(token:string)=>request(activationApp).post('/api/v1/auth/activate').set('Origin',origin).send({token,password})
    const stored=await db.userActivation.findUniqueOrThrow({where:{userId:user.id}})
    expect(stored.tokenHash).toBe(digestToken(user.token))
    expect(Buffer.from(user.token,'base64url')).toHaveLength(32)
    await activate(user.token).expect(400)
    await accounts.change(owner.id,user.id,'enable')
    const pending=await db.user.findUniqueOrThrow({where:{id:user.id}})
    expect(await repository.startSession({id:user.id,passwordHash:pending.passwordHash,role:'EDITOR'},digestToken('pending'),new Date(),new Date(Date.now()+60000))).toBeNull()
    await login(email).expect(401)
    const failing = createAdminAccountService(() => db, async () => { throw new Error('Synthetic audit failure') })
    await expect(failing.redeem(user.token, password)).rejects.toThrow('Synthetic audit failure')
    expect(await db.userActivation.findUnique({where:{userId:user.id}})).toMatchObject({tokenHash:digestToken(user.token)})
    expect(await db.user.findUnique({where:{id:user.id}})).toMatchObject({passwordHash:pending.passwordHash})
    expect(await db.auditLog.count({where:{entityId:user.id,action:'ADMIN_ACTIVATION_REDEEMED'}})).toBe(0)
    await request(activationApp).post('/api/v1/auth/activate').set('Origin','https://untrusted.example').send({token:user.token,password}).expect(403)
    const outcome=await Promise.all([activate(user.token),activate(user.token)])
    expect(outcome.map(response=>response.status).sort()).toEqual([200,400])
    expect(outcome[0].headers['cache-control']).toBe('private, no-store')
    expect(await db.userActivation.findUnique({where:{userId:user.id}})).toBeNull()
    expect(await db.auditLog.count({where:{entityId:user.id,action:'ADMIN_ACTIVATION_REDEEMED'}})).toBe(1)
    await request(activationApp).post(prefix+'login').set('Origin',origin).set('X-Auth-Intent','login').send({email,password}).expect(200)
    await expect(accounts.change(owner.id,owner.id,'reset')).rejects.toMatchObject({status:404})
    await expect(accounts.change(owner.id,owner.id,'disable')).rejects.toMatchObject({status:404})
    await expect(accounts.change(owner.id,owner.id,'role','EDITOR')).rejects.toMatchObject({status:404})
    const stillOwner=await db.user.findUniqueOrThrow({where:{id:owner.id}})
    expect([stillOwner.role,stillOwner.status,stillOwner.passwordHash]).toEqual([owner.role,owner.status,owner.passwordHash])
  })

  it('preserves activation and session invariants across replacement, rollback and account races', async () => {
    const accounts=createAdminAccountService(()=>db)
    const owner=await db.user.findUniqueOrThrow({where:{email:ownerEmail}})
    const email='activation-race-'+randomBytes(6).toString('hex')+'@example.test'
    const original=await accounts.create(owner.id,{email,name:'Activation race fixture',role:'ADMIN'})
    await accounts.change(owner.id,original.id,'enable')
    await db.userActivation.update({where:{userId:original.id},data:{createdAt:new Date(Date.now()-120000),expiresAt:new Date(Date.now()-60000)}})
    await expect(accounts.redeem(original.token,password)).rejects.toMatchObject({status:400})
    expect(await db.userActivation.count({where:{userId:original.id}})).toBe(1)
    expect(await db.auditLog.count({where:{entityId:original.id,action:'ADMIN_ACTIVATION_REDEEMED'}})).toBe(0)
    const issue=async()=>{
      const result=await accounts.change(owner.id,original.id,'replace')
      if (!('token' in result)) throw new Error('Expected credential')
      return result
    }
    const replacement=await issue()
    await expect(accounts.redeem(original.token,password)).rejects.toMatchObject({status:400})
    await accounts.change(owner.id,original.id,'disable')
    await expect(accounts.redeem(replacement.token,password)).rejects.toMatchObject({status:400})
    await accounts.change(owner.id,original.id,'enable')
    await expect(accounts.redeem(replacement.token,password)).rejects.toMatchObject({status:400})
    const fresh=await issue()
    const [redeemed,replaced]=await Promise.allSettled([accounts.redeem(fresh.token,password),issue()])
    if (redeemed.status==='rejected') {
      expect(replaced.status).toBe('fulfilled')
      if(replaced.status==='fulfilled') await accounts.redeem(replaced.value.token,password)
    } else expect(replaced.status).toBe('rejected')
    expect(await db.userActivation.count({where:{userId:original.id}})).toBe(0)
    const start=async()=>{
      const account=await db.user.findUniqueOrThrow({where:{id:original.id}})
      return repository.startSession({id:account.id,passwordHash:account.passwordHash,role:account.role},
        digestToken(randomBytes(32).toString('hex')),new Date(),new Date(Date.now()+60000))
    }
    const [session]=await Promise.all([start(),accounts.change(owner.id,original.id,'disable')])
    expect(await db.session.count({where:{userId:original.id,revokedAt:null}})).toBe(0)
    if (session) expect(session.id).toBe(original.id)
    await accounts.change(owner.id,original.id,'enable')
    const old=await db.user.findUniqueOrThrow({where:{id:original.id}})
    await Promise.all([start(),accounts.change(owner.id,original.id,'role','EDITOR')])
    const stale=await repository.startSession({id:old.id,passwordHash:old.passwordHash,role:old.role},
      digestToken(randomBytes(32).toString('hex')),new Date(),new Date(Date.now()+60000))
    expect(stale).toBeNull()
    expect((await db.user.findUniqueOrThrow({where:{id:original.id}})).role).toBe('EDITOR')
    await accounts.change(owner.id,original.id,'reset')
    expect(await db.session.count({where:{userId:original.id,revokedAt:null}})).toBe(0)
    await accounts.change(owner.id,original.id,'enable')
    await login(email).expect(401)
  })

  it('enforces reviewer roles, owner reauthentication and private audit projection', async () => {
    const owner = await db.user.findUniqueOrThrow({where:{email:ownerEmail}})
    await db.user.update({where:{email:editorEmail},data:{role:'EDITOR'}})
    const safeApp = createApp(repository,origins,true,createDashboardRepository(()=>db),undefined,undefined,
      createAdminAccountService(()=>db),undefined,()=>db)
    const signed = async (email:string) => {
      const result=await request(safeApp).post(prefix+'login').set('Origin',origin).set('X-Auth-Intent','login').send({email,password}).expect(200)
      const cookie=getCookie(result.headers).split(';')[0]
      const csrf=(await request(safeApp).get(prefix+'csrf').set('Cookie',cookie).expect(200)).body.data.token as string
      return {cookie,csrf}
    }
    const ownerSession=await signed(ownerEmail)
    const editorSession=await signed(editorEmail)
    const admin='/api/v1/admin/users'
    const audit='/api/v1/admin/audit-logs'
    for(const path of [admin,audit]) {
      await request(safeApp).get(path).expect(401)
      await request(safeApp).get(path).set('Cookie',editorSession.cookie).expect(403)
    }
    const ownerPost=(path:string)=>request(safeApp).post(path).set('Cookie',ownerSession.cookie)
      .set('Origin',origin).set('X-CSRF-Token',ownerSession.csrf)
    await ownerPost(admin).send({}).expect(403)
    const verified=await ownerPost(admin+'/reauthenticate').send({password}).expect(200)
    const proof=verified.body.data.proof as string
    await ownerPost(admin+'/'+owner.id+'/disable').set('X-Admin-Reauthentication',proof)
      .type('text/plain').send('{}').expect(415)
    const another=await signed(ownerEmail)
    await request(safeApp).post(admin).set('Cookie',another.cookie).set('Origin',origin)
      .set('X-CSRF-Token',another.csrf).set('X-Admin-Reauthentication',proof).send({}).expect(403)
    await ownerPost(admin).set('X-Admin-Reauthentication',proof).send({name:'Invalid owner',email:'noowner@example.test',role:'OWNER'}).expect(400)
    await ownerPost(admin+'/'+owner.id+'/disable').set('X-Admin-Reauthentication',proof).send({}).expect(404)
    const userList=await request(safeApp).get(admin).set('Cookie',ownerSession.cookie).expect(200)
    expect(userList.body.data.every((row:object)=>!Object.hasOwn(row,'passwordHash'))).toBe(true)
    const log=await db.auditLog.create({data:{action:'UNRECOGNIZED_SECRET_FIXTURE',entityType:'Private fixture',
      entityId:'unsafe historical field',actorId:owner.id,changeMetadata:{password:'synthetic sensitive fixture'}}})
    const detail=await request(safeApp).get(audit+'/'+log.id).set('Cookie',ownerSession.cookie).expect('Cache-Control','private, no-store').expect(200)
    expect(detail.body.data).toMatchObject({action:'OTHER',entityType:'Other',entityId:null})
    expect(detail.body.data).not.toHaveProperty('changeMetadata')
    expect(JSON.stringify(detail.body)).not.toContain('synthetic sensitive fixture')
    await request(safeApp).get(audit+'?limit=101').set('Cookie',ownerSession.cookie).expect(400)
    await request(safeApp).patch(audit+'/'+log.id).set('Cookie',ownerSession.cookie).send({}).expect(404)
    const passwordPath='/api/v1/auth/password'
    const passwordChange=()=>request(safeApp).post(passwordPath).set('Cookie',editorSession.cookie)
      .set('Origin',origin).set('X-CSRF-Token',editorSession.csrf)
    const next=randomBytes(32).toString('hex')
    await passwordChange().send({current:'incorrect',next,confirmation:next}).expect(403)
    await passwordChange().send({current:password,next,confirmation:next+'x'}).expect(400)
    await passwordChange().send({current:password,next,confirmation:next}).expect(200)
    await request(safeApp).get(prefix+'me').set('Cookie',editorSession.cookie).expect(401)
    await request(safeApp).post(prefix+'login').set('Origin',origin).set('X-Auth-Intent','login').send({email:editorEmail,password}).expect(401)
    await request(safeApp).post(prefix+'login').set('Origin',origin).set('X-Auth-Intent','login').send({email:editorEmail,password:next}).expect(200)
    await db.user.update({where:{email:editorEmail},data:{passwordHash:await hashPassword(password)}})
  })

  it('validates uploads and protects private derivatives, references and lifecycle', async () => {
    const storage=await mkdtemp(join(tmpdir(),'ceynature-media-test-'))
    const media=createMediaService(()=>db,storage)
    const mediaApp=createApp(repository,origins,true,createDashboardRepository(()=>db),
      createAdminTourRepository(()=>db),kind=>createContentRepository(kind,()=>db),createAdminAccountService(()=>db),media,()=>db)
    const url='/api/v1/admin/media'
    const signedIn=async(email:string)=>{
      const result=await request(mediaApp).post(prefix+'login').set('Origin',origin).set('X-Auth-Intent','login').send({email,password}).expect(200)
      const cookie=getCookie(result.headers).split(';')[0]
      const csrf=(await request(mediaApp).get(prefix+'csrf').set('Cookie',cookie).expect(200)).body.data.token as string
      return {cookie,csrf}
    }
    const owner=await signedIn(ownerEmail)
    const editor=await signedIn(editorEmail)
    const png=await sharp({create:{width:16,height:10,channels:3,background:'#123D35'}}).png().toBuffer()
    const send=(cookie:string,csrf:string)=>request(mediaApp).post(url).set('Cookie',cookie).set('Origin',origin).set('X-CSRF-Token',csrf)
    const post=(path:string,identity:typeof owner)=>request(mediaApp).post(path).set('Cookie',identity.cookie).set('Origin',origin).set('X-CSRF-Token',identity.csrf)
    await request(mediaApp).post(url).attach('image',png,'fixture.png').expect(401)
    await send(editor.cookie,'bad').attach('image',png,'fixture.png').expect(403)
    await send(editor.cookie,editor.csrf).set('Origin','https://bad.example').attach('image',png,'fixture.png').expect(403)
    await send(editor.cookie,editor.csrf).field('altText','Fixture').attach('image',Buffer.from('<svg></svg>'),'fixture.png').expect(400)
    await send(editor.cookie,editor.csrf).field('altText','Fixture').attach('image',Buffer.concat([png.subarray(0,12),Buffer.alloc(4)]),'bad.png').expect(400)
    await send(editor.cookie,editor.csrf).field('altText','Fixture').attach('image',Buffer.alloc(10485761),'big.png').expect(413)
    const marker=Buffer.from('000000086163544c000000010000000000000000','hex')
    await send(editor.cookie,editor.csrf).field('altText','Fixture').attach('image',Buffer.concat([png.subarray(0,33),marker,png.subarray(33)]),'animated.png').expect(400)
    const slug='media-fixture-'+randomBytes(6).toString('hex')
    let mediaId:string|undefined
    try {
      const uploaded=(await send(editor.cookie,editor.csrf).field('altText','Synthetic image').attach('image',png,'Fixture.GIF').expect(201)).body.data
      mediaId=uploaded.id as string
      expect(uploaded).toMatchObject({sourceMimeType:'image/png',width:16,height:10})
      expect(uploaded).not.toHaveProperty('storageKey')
      const target=url+'/'+mediaId
      await request(mediaApp).get(target+'/image').expect(401)
      await request(mediaApp).get(url+'/invalid/image').set('Cookie',editor.cookie).expect(400)
      await request(mediaApp).get(target+'/image?variant=thumb').set('Cookie',editor.cookie)
        .expect('Content-Type',/image\/webp/).expect('Cache-Control','private, no-store').expect('X-Content-Type-Options','nosniff').expect(200)
      await post(target+'/archive',editor).send({version:uploaded.updatedAt}).expect(403)
      const tour=await db.tour.create({data:{slug,code:slug,title:'Fixture',shortDescription:'Fixture',detailedDescription:'Fixture',durationDays:1,durationNights:0,category:'Fixture',travelStyle:'Fixture',galleryImages:[],highlights:[],inclusions:[],exclusions:[]}})
      const attach=(id:string|null,version:string)=>request(mediaApp).patch(url+'/attachments/tours/'+tour.id).set('Cookie',editor.cookie)
        .set('Origin',origin).set('X-CSRF-Token',editor.csrf).send({mediaId:id,version})
      const attached=(await attach(mediaId,tour.updatedAt.toISOString()).expect(200)).body.data
      await post(target+'/archive',owner).send({version:uploaded.updatedAt}).expect(409)
      expect((await db.tour.findUniqueOrThrow({where:{id:tour.id}})).coverMediaId).toBe(mediaId)
      await request(mediaApp).get('/api/v1/tours/'+slug).expect(404)
      await db.tour.update({where:{id:tour.id},data:{publicationStatus:'PUBLISHED'}})
      const publicTour=await request(mediaApp).get('/api/v1/tours/'+slug).expect(200)
      expect(publicTour.body.data).not.toHaveProperty('coverMediaId')
      expect(JSON.stringify(publicTour.body)).not.toContain(mediaId)
      const draft=await db.tour.update({where:{id:tour.id},data:{publicationStatus:'DRAFT'}})
      expect(attached.updatedAt).toBeDefined()
      await attach(null,draft.updatedAt.toISOString()).expect(200)
      const archived=(await post(target+'/archive',owner).send({version:uploaded.updatedAt}).expect(200)).body.data
      const current=await db.tour.findUniqueOrThrow({where:{id:tour.id}})
      await attach(mediaId,current.updatedAt.toISOString()).expect(409)
      await post(target+'/restore',owner).send({version:archived.updatedAt}).expect(200)
      const {body}=await request(mediaApp).get(url+'/reconcile').set('Cookie',owner.cookie).expect(200)
      expect(body.data).toEqual({missing:0,untracked:0,unsafe:0})

      const roots: string[] = []
      try {
        for (const stage of ['backup', 'restore']) {
          roots.push(await mkdtemp(join(tmpdir(), 'ceynature-media-test-' + stage + '-')))
        }
        const [backup, restored] = roots
        const restoredMedia = createMediaService(() => db, restored)
        const asset = await db.mediaAsset.findUniqueOrThrow({ where: { id: mediaId } })
        const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
        for (const variant of ['display', 'thumb'] as const) {
          const leaf = asset.storageKey + '-' + variant + '.webp'
          const expected = digest(await readFile(join(storage, leaf)))
          await copyFile(join(storage, leaf), join(backup, leaf))
          await copyFile(join(backup, leaf), join(restored, leaf))
          expect(digest(await readFile(join(backup, leaf)))).toBe(expected)
          const recovered = await restoredMedia.image(asset.id, variant)
          expect(digest(recovered)).toBe(expected)
          expect(await sharp(recovered).metadata()).toMatchObject({ format: 'webp', width: 16, height: 10 })
        }
        expect(await restoredMedia.reconcile()).toEqual({ missing: 0, untracked: 0, unsafe: 0 })
      } finally {
        for (const root of roots) {
          for (const leaf of await readdir(root)) await unlink(join(root, leaf))
          await rmdir(root)
        }
      }
    } finally {
      await db.tour.deleteMany({where:{slug}})
      if(mediaId)await db.mediaAsset.delete({where:{id:mediaId}})
      for(const leaf of await readdir(storage)){
        expect(leaf).toMatch(/^[0-9a-f]{32}-(display|thumb)\.webp$/)
        await unlink(join(storage,leaf))
      }
      await rmdir(storage)
    }
  })

  it('enforces business boundaries and preserves CRM, supplier and rate history', async () => {
    const root = '/api/v1/admin'
    const safeApp = createApp(repository, origins, true, undefined, undefined, undefined, undefined, undefined, () => db)
    const adminEmail = randomBytes(6).toString('hex') + '@example.test'
    await db.user.create({ data: { name: 'Synthetic business admin', email: adminEmail, passwordHash: await hashPassword(password), role: 'ADMIN' } })
    async function signIn(email: string) {
      const response = await request(safeApp).post(prefix + 'login').set('Origin', origin)
        .set('X-Auth-Intent', 'login').send({ email, password }).expect(200)
      const cookie = getCookie(response.headers).split(';')[0]
      const csrf = (await request(safeApp).get(prefix + 'csrf').set('Cookie', cookie).expect(200)).body.data.token as string
      const get = (path: string) => request(safeApp).get(root + path).set('Cookie', cookie)
      const send = (method: 'post' | 'patch', path: string, body: object) => request(safeApp)[method](root + path)
        .set('Cookie', cookie).set('Origin', origin).set('X-CSRF-Token', csrf).send(body)
      return { cookie, get, send, id: response.body.data.id as string }
    }

    const owner = await signIn(ownerEmail)
    const admin = await signIn(adminEmail)
    const editor = await signIn(editorEmail)
    const customers: string[] = []
    const suppliers: string[] = []
    const customerData = { firstName: 'Synthetic', lastName: 'CRM', phone: '+12025550123' }
    const inquiryData = { source: 'PHONE', receivedAt: '2026-12-04T10:00:00+05:30', adults: 2, children: 1, currency: 'USD', budgetMin: '10.10', budgetMax: '99.99' }
    async function createCustomer() {
      const { body } = await admin.send('post', '/customers', customerData).expect(201)
      customers.push(body.data.id)
      return body.data
    }
    try {
      await request(safeApp).get(root + '/customers').expect('Cache-Control', 'private, no-store').expect(401)
      await request(safeApp).post('/api/v1/inquiries').send(inquiryData).expect(404)
      await request(safeApp).get('/api/v1/suppliers').expect(404)
      for (const path of ['/customers', '/inquiries', '/follow-ups', '/suppliers', '/business/dashboard', '/business/options?kind=customers']) {
        await editor.get(path).expect(403)
      }
      await editor.send('post', '/customers', customerData).expect(403)
      await request(safeApp).post(root + '/customers').set('Cookie', admin.cookie).set('Origin', origin).send(customerData).expect(403)
      await admin.send('post', '/customers', { ...customerData, actorId: editor.id }).expect(400)
      const customer = await createCustomer()
      const other = await createCustomer()
      expect(other.duplicateWarning).toBe(true)
      expect((await admin.get('/customers?limit=1').expect(200)).body.data[0]).not.toHaveProperty('phone')
      const customerPath = '/customers/' + customer.id
      await admin.send('post', customerPath + '/archive', { version: customer.updatedAt }).expect(403)
      await admin.send('patch', customerPath, { ...customerData, version: '2025-01-01T00:00:00.000Z' }).expect(409)
      const inquiry = (await admin.send('post', '/inquiries', { ...inquiryData, customerId: customer.id, assignedToId: admin.id }).expect(201)).body.data
      expect(inquiry).toMatchObject({ travellers: 3, budgetMin: '10.1', budgetMax: '99.99', status: 'NEW' })
      const inquiryPath = '/inquiries/' + inquiry.id
      await admin.send('post', inquiryPath + '/status', { status: 'CONFIRMED', version: inquiry.updatedAt }).expect(400)
      await admin.send('post', inquiryPath + '/status', { status: 'READY_FOR_QUOTATION', version: inquiry.updatedAt }).expect(409)
      await admin.send('post', inquiryPath + '/assign', { assignedToId: editor.id, version: inquiry.updatedAt }).expect(400)
      const contacted = (await admin.send('post', inquiryPath + '/status', { status: 'CONTACTED', version: inquiry.updatedAt }).expect(200)).body.data
      await admin.send('post', inquiryPath + '/status', { status: 'CANCELLED', version: contacted.updatedAt }).expect(400)
      const closed = (await admin.send('post', inquiryPath + '/status', { status: 'CLOSED_LOST', reason: 'Synthetic closure', version: contacted.updatedAt }).expect(200)).body.data
      await admin.send('post', inquiryPath + '/status', { status: 'REQUIREMENTS_GATHERING', reason: 'Synthetic reopening', version: closed.updatedAt }).expect(403)
      await owner.send('post', inquiryPath + '/status', { status: 'REQUIREMENTS_GATHERING', reason: 'Synthetic reopening', version: closed.updatedAt }).expect(200)
      expect((await owner.get(inquiryPath + '/history').expect(200)).body.meta.total).toBe(3)

      const communication = { inquiryId: inquiry.id, channel: 'PHONE', direction: 'INBOUND', occurredAt: inquiryData.receivedAt, subject: 'Synthetic call', summary: 'Synthetic notes' }
      await admin.send('post', '/customers/' + other.id + '/communications', communication).expect(400)
      await admin.send('post', customerPath + '/communications', communication).expect(201)
      expect((await admin.get(customerPath + '/communications').expect(200)).body.meta.total).toBe(1)
      const task = (await admin.send('post', '/follow-ups', { customerId: customer.id, inquiryId: inquiry.id, assignedToId: admin.id, title: 'Synthetic follow-up', dueAt: inquiryData.receivedAt }).expect(201)).body.data
      await admin.send('post', '/follow-ups/' + task.id + '/complete', { version: task.updatedAt }).expect(200)
      await admin.send('post', '/follow-ups/' + task.id + '/cancel', { version: task.updatedAt }).expect(409)
      const archived = (await owner.send('post', customerPath + '/archive', { version: customer.updatedAt }).expect(200)).body.data
      await admin.send('post', '/inquiries', { ...inquiryData, customerId: customer.id }).expect(409)
      await owner.send('post', customerPath + '/restore', { version: archived.updatedAt }).expect(200)

      const supplier = (await admin.send('post', '/suppliers', { businessName: 'Synthetic supplier', category: 'HOTEL' }).expect(201)).body.data
      suppliers.push(supplier.id)
      const sp = '/suppliers/' + supplier.id
      const service = (await admin.send('post', sp + '/services', { name: 'Synthetic service' }).expect(201)).body.data
      await admin.send('post', sp + '/contacts', { name: 'Synthetic contact', primary: true }).expect(201)
      await admin.send('post', sp + '/contacts', { name: 'Second primary', primary: true }).expect(409)
      const rateData = { serviceId: service.id, name: 'Synthetic rate', rateType: 'Rate fixture', currency: 'LKR', amount: '100.25', unit: 'PER_ROOM_PER_NIGHT', validFrom: '2026-12-20', validUntil: '2026-12-31' }
      const draft = (await admin.send('post', sp + '/rates', rateData).expect(201)).body.data
      const active = (await admin.send('post', sp + '/rates/' + draft.id + '/activate', { version: draft.updatedAt }).expect(200)).body.data
      expect(active.amount).toBe('100.25')
      const overlap = (await admin.send('post', sp + '/rates', { ...rateData, name: 'Synthetic overlap' }).expect(201)).body.data
      await admin.send('post', sp + '/rates/' + overlap.id + '/activate', { version: overlap.updatedAt }).expect(409)
      const revision = (await admin.send('patch', sp + '/rates/' + active.id, { ...rateData, amount: '120.25', version: active.updatedAt }).expect(200)).body.data
      expect(revision.previousRateId).toBe(active.id)
      await admin.send('post', sp + '/rates/' + revision.id + '/activate', { version: revision.updatedAt }).expect(200)
      expect((await admin.get(sp + '/rates').expect(200)).body.data.find((row: { id: string }) => row.id === active.id))
        .toMatchObject({ amount: '100.25', lifecycle: 'SUPERSEDED' })
      const nextWindow = { ...rateData, validFrom: '2027-01-01', validUntil: '2027-01-15' }
      const raceA = (await admin.send('post', sp + '/rates', { ...nextWindow, name: 'Synthetic race A' }).expect(201)).body.data
      const raceB = (await admin.send('post', sp + '/rates', { ...nextWindow, name: 'Synthetic race B' }).expect(201)).body.data
      const race = await Promise.all([raceA, raceB].map(row =>
        admin.send('post', sp + '/rates/' + row.id + '/activate', { version: row.updatedAt })))
      expect(race.map(response => response.status).sort()).toEqual([200, 409])
      await admin.send('post', sp + '/availability', { serviceId: service.id, startDate: '2026-12-20', endDate: '2026-12-31',
        status: 'UNKNOWN', source: 'Synthetic observation', checkedAt: '2026-01-01T12:00:00Z' }).expect(201)
      const evaluation = { safetyLegal: 0, quality: 5, price: 5, reliability: 5, communication: 5 }
      expect((await admin.send('post', sp + '/evaluations', evaluation).expect(201)).body.data.weightedScore).toBe(70)
      expect((await admin.send('post', sp + '/evaluations', { ...evaluation, safetyLegal: null }).expect(201)).body.data.weightedScore).toBeNull()
      const verification = { version: supplier.updatedAt, evidenceSummary: 'Synthetic review', registrationAssessment: 'SATISFIED',
        insuranceAssessment: 'SATISFIED', safetyAssessment: 'SATISFIED', decision: 'VERIFIED' }
      await admin.send('post', sp + '/verifications/decision', verification).expect(403)
      await owner.send('post', sp + '/verifications/decision', { ...verification, safetyAssessment: 'UNKNOWN' }).expect(400)
      await owner.send('post', sp + '/verifications/decision', verification).expect(201)
      const verified = (await admin.get(sp).expect(200)).body.data
      expect(verified.planningEligibility).toBe('ELIGIBLE_FOR_PLANNING')
      await admin.send('post', sp + '/suspend', { version: verified.updatedAt }).expect(403)
      const suspended = (await owner.send('post', sp + '/suspend', { version: verified.updatedAt }).expect(200)).body.data
      expect(suspended.planningEligibility).toBe('SUSPENDED')
      const restored = (await owner.send('post', sp + '/restore', { version: suspended.updatedAt }).expect(200)).body.data
      expect(restored.planningEligibility).toBe('REQUIRES_VERIFICATION')
      expect((await admin.get('/business/dashboard').expect(200)).body.data).toMatchObject({ prelaunch: true })
      await admin.get('/audit-logs').expect(403)
      expect((await owner.get('/audit-logs?action=CRM_INQUIRY_STATUS').expect(200)).body.meta.total).toBe(3)
    } finally {
      const supplierId = { in: suppliers }
      const customerId = { in: customers }
      const inquiry = { customerId }
      await db.$transaction([
        db.supplierAvailability.deleteMany({ where: { supplierId } }),
        db.supplierEvaluation.deleteMany({ where: { supplierId } }),
        db.supplierVerification.deleteMany({ where: { supplierId } }),
        db.supplierRate.deleteMany({ where: { supplierId, previousRateId: { not: null } } }),
        db.supplierRate.deleteMany({ where: { supplierId } }),
        db.supplierContact.deleteMany({ where: { supplierId } }),
        db.supplierService.deleteMany({ where: { supplierId } }),
        db.supplier.deleteMany({ where: { id: supplierId } }),
        db.customerCommunication.deleteMany({ where: { customerId } }),
        db.followUpTask.deleteMany({ where: { customerId } }),
        db.inquiryStatusHistory.deleteMany({ where: { inquiry } }),
        db.inquiry.deleteMany({ where: { customerId } }),
        db.customer.deleteMany({ where: { id: customerId } }),
      ])
    }
  }, 15000)

  it('publishes and withdraws four synthetic records with dependency, visibility and audit checks', async () => {
    const owner = await db.user.findUniqueOrThrow({ where: { email: ownerEmail } })
    const editor = await db.user.findUniqueOrThrow({ where: { email: editorEmail } })
    const nonce = randomBytes(6).toString('hex')
    const slug = 'review-' + nonce
    const title = 'Fixture ' + nonce
    const shared = { slug, shortDescription: title, detailedDescription: title }
    const [destination, experience, journal, tour] = await db.$transaction([
      db.destination.create({ data: { ...shared, name: title, region: 'Test', travelSeason: 'Test', attractions: [], imageReferences: [] } }),
      db.experience.create({ data: { ...shared, title, category: 'Test', imageReferences: [] } }),
      db.blogPost.create({ data: { slug, title, excerpt: title, content: title, category: 'Test' } }),
      db.tour.create({ data: { ...shared, title, code: 'TEST-' + nonce.toUpperCase(), durationDays: 1,
        durationNights: 0, travelStyle: 'Test', category: 'Test', highlights: [], inclusions: [], exclusions: [], galleryImages: [] } }),
    ])
    const records = { destinations: destination, experiences: experience, journal, tours: tour }
    type Kind = keyof typeof records
    const publish = (kind: Kind) => decision.parse({ kind, id: records[kind].id, slug,
      version: records[kind].updatedAt.toISOString(), action: 'PUBLISH', approvedFacts: true,
      approvedImageRights: true, informationalOnly: true, reviewId: 'SYNTHETIC-ONLY' })
    const visible = async (kind: Kind, expected: boolean) => {
      const path = '/api/v1/' + (kind === 'journal' ? 'blog' : kind)
      await request(app).get(path + '/' + slug).expect(expected ? 200 : 404)
      const list = await request(app).get(path).query({ search: nonce }).expect(200)
      expect(list.body.meta.total).toBe(expected ? 1 : 0)
      expect(list.body.data.map((item: { id: string }) => item.id)).toEqual(expected ? [records[kind].id] : [])
    }
    const changes = new Map<Kind, ReturnType<typeof decision.parse>>()
    try {
      await db.itineraryDay.create({ data: { tourId: tour.id, destinationId: destination.id, dayNumber: 1,
        sortOrder: 1, title, description: title, activities: [] } })
      await expect(changePublication(publish('tours'), owner.id)).rejects.toMatchObject({ status: 409 })
      await expect(changePublication(publish('destinations'), editor.id)).rejects.toMatchObject({ status: 409 })
      for (const kind of Object.keys(records) as Kind[]) {
        await visible(kind, false)
        const result = await changePublication(publish(kind), owner.id)
        await expect(changePublication(publish(kind), owner.id)).rejects.toMatchObject({ status: 409 })
        changes.set(kind, decision.parse({ kind, id: result.id, slug, version: result.updatedAt.toISOString(), action: 'WITHDRAW' }))
        await visible(kind, true)
      }
      await expect(changePublication(changes.get('destinations')!, owner.id)).rejects.toMatchObject({ status: 409 })
      await visible('tours', true)
      for (const kind of [...changes.keys()].reverse()) {
        await changePublication(changes.get(kind)!, owner.id)
        await visible(kind, false)
        const events = await db.auditLog.findMany({ where: { entityId: records[kind].id, actorId: owner.id } })
        expect(events.map(event => event.action).sort()).toEqual(['CONTENT_PUBLISHED', 'CONTENT_WITHDRAWN'])
      }
    } finally {
      await db.$transaction([
        db.itineraryDay.deleteMany({ where: { tourId: tour.id } }),
        db.tour.delete({ where: { id: tour.id } }), db.destination.delete({ where: { id: destination.id } }),
        db.experience.delete({ where: { id: experience.id } }), db.blogPost.delete({ where: { id: journal.id } }),
      ])
    }
  }, 30000)

})
