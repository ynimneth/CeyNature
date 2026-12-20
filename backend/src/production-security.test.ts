import { randomBytes } from 'node:crypto'
import express, { type Request, type Response } from 'express'
import { z } from 'zod'
import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { createApp } from './app.ts'
import { apiBudget } from './middleware/production-security.ts'
import { createAuthRepository, type AuthUser } from './repositories/auth.repository.ts'
import { digestToken, idleTimeout, sessionLifetime } from './services/auth.service.ts'
import { createWindowCounter } from './services/login-limiter.ts'
import { hashPassword } from './services/password.ts'
import { createMediaService } from './services/admin-media.service.ts'
import { apiErrorHandler } from './middleware/api-error.middleware.ts'
import { handle } from './controllers/admin-tour.controller.ts'

const origin = 'https://preview.invalid'
const cookieName = '__Host-ceynature_session'
const token = () => randomBytes(32).toString('base64url')

function fixture(role: AuthUser['role'] = 'ADMIN') {
  const repository = createAuthRepository(() => { throw new Error('No fixture database') })
  const user = { id: 'fixture', name: 'Synthetic', email: 'fixture@example.test', role }
  const credential = token()
  const session = {
    id: 'fixture-session', createdAt: new Date(), lastActivityAt: new Date(),
    expiresAt: new Date(Date.now() + sessionLifetime), revokedAt: null,
    user: { ...user, status: 'ACTIVE' as const, activation: null },
  }
  const lookup = vi.spyOn(repository, 'findSession').mockResolvedValue(session)
  const audit = vi.spyOn(repository, 'audit').mockResolvedValue(undefined)
  const logout = vi.spyOn(repository, 'logout').mockResolvedValue(undefined)
  // Exercise the secure-cookie branch without disabling any production setting.
  const api = request(createApp(repository, new Set([origin]), false))
  return { api, repository, session, user, credential, lookup, audit, logout, cookie: cookieName + '=' + credential }
}

describe('secure session HTTP contract with isolated repository doubles', () => {
  it('rotates opaque credentials and issues only a host-only secure cookie and safe profile', async () => {
    const { api, repository, user, credential, cookie } = fixture()
    const password = token()
    vi.spyOn(repository, 'findUser').mockResolvedValue({
      id: user.id, role: user.role, status: 'ACTIVE', passwordHash: await hashPassword(password),
    })
    const start = vi.spyOn(repository, 'startSession').mockResolvedValue(user)
    const login = await api.post('/api/v1/auth/login').set('Cookie', cookie)
      .set('Origin', origin).set('X-Auth-Intent', 'login').send({ email: user.email, password })
    expect(login.status).toBe(200)
    expect(login.body.data).toEqual(user)
    expect(login.headers['cache-control']).toContain('no-store')
    const [pair, ...attrs] = login.headers['set-cookie'][0].split('; ')
    const [name, rotated] = pair.split('=')
    expect(name).toBe(cookieName)
    expect(rotated.length === 43 && rotated !== credential).toBe(true)
    expect(attrs).toEqual(expect.arrayContaining(['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=43200']))
    expect(attrs.some((a: string) => a.startsWith('Domain='))).toBe(false)
    const [, digest, created, expires, prior] = start.mock.calls[0]
    expect(digest === digestToken(rotated) && prior === digestToken(credential)).toBe(true)
    expect(expires.getTime() - created.getTime()).toBe(sessionLifetime)
  })

  it('requires login intent, JSON and trusted Origin before checking credentials', async () => {
    const { api, repository } = fixture()
    const lookup = vi.spyOn(repository, 'findUser')
    const login = () => api.post('/api/v1/auth/login')
    await login().set('Origin', origin).send({}).expect(403)
    await login().set('X-Auth-Intent', 'login').send({}).expect(403)
    await login().set('Origin', origin).set('X-Auth-Intent', 'login').send('text').expect(403)
    await login().set('Origin', origin).set('X-Auth-Intent', 'login').send({ value: 'a'.repeat(5000) }).expect(413)
    expect(lookup).not.toHaveBeenCalled()
  })

  it('denies disabled accounts even with the matching synthetic password', async () => {
    const { api, repository, user } = fixture()
    const password = token()
    vi.spyOn(repository, 'findUser').mockResolvedValue({
      id: user.id, role: user.role, status: 'DISABLED', passwordHash: await hashPassword(password),
    })
    const start = vi.spyOn(repository, 'startSession')
    const response = await api.post('/api/v1/auth/login').set('Origin', origin)
      .set('X-Auth-Intent', 'login').send({ email: user.email, password })
    expect(response.status).toBe(401)
    expect(response.headers['set-cookie']).toBeUndefined()
    expect(start).not.toHaveBeenCalled()
  })

  it('rejects revoked, expired, idle, disabled and pending-activation sessions', async () => {
    const { api, cookie, lookup, session } = fixture()
    for (const change of [
      { revokedAt: new Date() }, { expiresAt: new Date() },
      { lastActivityAt: new Date(Date.now() - idleTimeout) },
      { user: { ...session.user, status: 'DISABLED' as const } },
      { user: { ...session.user, activation: { userId: session.user.id } } },
    ]) {
      lookup.mockResolvedValueOnce({ ...session, ...change })
      await api.get('/api/v1/auth/me').set('Cookie', cookie).expect(401)
    }
  })

  it('checks Origin and CSRF on admin writes, binds logout to the session and clears matching attributes', async () => {
    const { api, cookie, logout } = fixture()
    const csrf = await api.get('/api/v1/auth/csrf').set('Cookie', cookie).expect(200)
    expect(csrf.headers['cache-control']).toContain('no-store')
    const write = () => api.post('/api/v1/admin/tours').set('Cookie', cookie)
    await write().set('Origin', origin).send({}).expect(403)
    await write().set('Origin', origin).set('X-CSRF-Token', token()).send({}).expect(403)
    await write().set('Origin', 'https://other.invalid').set('X-CSRF-Token', csrf.body.data.token).send({}).expect(403)
    const signOut = () => api.post('/api/v1/auth/logout').set('Cookie', cookie).set('Origin', origin)
    await signOut().expect(403)
    await signOut().set('X-CSRF-Token', token()).expect(403)
    expect(logout).not.toHaveBeenCalled()
    const response = await signOut().set('X-CSRF-Token', csrf.body.data.token).expect(200)
    expect(logout).toHaveBeenCalledOnce()
    const parts = response.headers['set-cookie'][0].split('; ')
    expect(parts).toEqual(expect.arrayContaining([cookieName + '=', 'Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/']))
    expect(parts.some((a: string) => a.startsWith('Domain='))).toBe(false)
    expect(parts.some((a: string) => a.startsWith('Expires=') && Date.parse(a.slice(8)) <= Date.now())).toBe(true)
  })

  it('enforces the business and owner boundaries on the server', async () => {
    const editor = fixture('EDITOR')
    for (const path of ['customers', 'inquiries', 'suppliers', 'follow-ups', 'business/dashboard']) {
      await editor.api.get('/api/v1/admin/' + path).set('Cookie', editor.cookie).expect(403)
    }
    expect(editor.audit).toHaveBeenCalledTimes(5)
    const admin = fixture('ADMIN')
    for (const path of ['users', 'audit-logs/options', 'media/reconcile']) {
      await admin.api.get('/api/v1/admin/' + path).set('Cookie', admin.cookie).expect(403)
    }
    const owner = fixture('OWNER')
    await owner.api.get('/api/v1/admin/audit-logs/options').set('Cookie', owner.cookie).expect(200)
    await owner.api.get('/api/v1/admin/audit-logs/options').expect(401)
  })
})

describe('sensitive response handling', () => {
  it('prevents caching of successful session, owner and private image responses', async () => {
    const { repository, cookie } = fixture('OWNER')
    const media = createMediaService(() => { throw new Error('No database') })
    vi.spyOn(media, 'image').mockResolvedValue(Buffer.from('synthetic-image'))
    const api = request(createApp(repository, new Set([origin]), false,
      undefined, undefined, undefined, undefined, media))
    for (const path of ['auth/me', 'admin/audit-logs/options',
      'admin/media/00000000-0000-4000-8000-000000000000/image']) {
      const result = await api.get('/api/v1/' + path).set('Cookie', cookie).expect(200)
      expect(result.headers['cache-control']).toContain('no-store')
      if (path.endsWith('/image')) expect(result.headers['content-type']).toContain('image/webp')
    }
    expect(media.image).toHaveBeenCalledOnce()
  })

  it('returns and logs only fixed messages for unexpected repository failures', async () => {
    const { api, lookup, cookie } = fixture()
    const marker = token()
    lookup.mockRejectedValueOnce(new Error('Synthetic private record ' + marker))
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const result = await api.get('/api/v1/auth/me').set('Cookie', cookie).expect(500)
      expect(result.body).toEqual({ success: false, error: {
        code: 'INTERNAL_ERROR', message: 'An unexpected server error occurred.',
      } })
      expect(result.headers['cache-control']).toContain('no-store')
      expect(log.mock.calls).toEqual([['Unhandled API error']])
    } finally {
      log.mockRestore()
    }
  })

  it('closes a partial response without forwarding raw error details to Express', () => {
    const destroy = vi.fn()
    const next = vi.fn()
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      apiErrorHandler(new Error(token()), {} as Request,
        { headersSent: true, destroy } as unknown as Response, next)
      expect(destroy).toHaveBeenCalledWith()
      expect(next).not.toHaveBeenCalled()
      expect(log.mock.calls).toEqual([['API response interrupted']])
    } finally {
      log.mockRestore()
    }
  })

  it('does not echo unrecognized nested property names in admin validation errors', async () => {
    const app = express().post('/', express.json(), handle(async req => {
      z.strictObject({ nested: z.strictObject({}) }).parse(req.body)
    }))
    const marker = token()
    const result = await request(app).post('/').send({ nested: { [marker]: true } }).expect(400)
    expect(result.body.error.message).toBe('Unexpected or invalid request fields.')
  })
})

describe('bounded preview throttles', () => {
  it('caps key storage and releases expired buckets', () => {
    let now = 0
    const count = createWindowCounter(60000, 1, () => now)
    expect(count('a', 1)).toBe(0)
    expect(count('b', 1)).toBe(60)
    now = 60000
    expect(count('b', 1)).toBe(0)
  })
  it('uses the socket peer even when supplied addresses change', async () => {
    const app = express().use(apiBudget(1)).get('/', (_req, res) => { res.sendStatus(200) })
    await request(app).get('/').set('X-Forwarded-For', '192.0.2.1').expect(200)
    const denied = await request(app).get('/').set('X-Forwarded-For', '192.0.2.2').expect(429)
    expect(Number(denied.headers['retry-after'])).toBeGreaterThan(0)
  })
})
