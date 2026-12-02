import { expect, it } from 'vitest'
import { randomBytes } from 'node:crypto'
import { hashPassword, verifyPassword } from './services/password.ts'
import { digestToken, readSessionToken } from './services/auth.service.ts'
import { loginSchema, ownerSchema } from './validators/auth.validators.ts'
import { createLoginLimiter } from './services/login-limiter.ts'

it('uses salted Argon2id and verifies only the matching password', async () => {
  const password = randomBytes(32).toString('hex')
  const first = await hashPassword(password)
  const second = await hashPassword(password)
  expect(first).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
  expect(first).not.toBe(second)
  expect(await verifyPassword(password, first)).toBe(true)
  expect(await verifyPassword(password + '!', first)).toBe(false)
  expect(await verifyPassword(password)).toBe(false)
})

it('normalizes email and validates creation length without altering the password', () => {
  const password = '  long test phrase  '
  expect(loginSchema.parse({ email: ' TEST@Example.test ', password })).toEqual({ email: 'test@example.test', password })
  expect(ownerSchema.safeParse({ name: 'Synthetic', email: 'test@example.test', password: 'short' }).success).toBe(false)
  expect(loginSchema.safeParse({ email: 'test@example.test', password: 'x'.repeat(129) }).success).toBe(false)
})

it('accepts one well-formed cookie and hashes the token', () => {
  const token = randomBytes(32).toString('base64url')
  expect(readSessionToken('other=1; session=' + token, 'session')).toBe(token)
  expect(readSessionToken('session=' + token + '; session=' + token, 'session')).toBeUndefined()
  expect(readSessionToken('session=invalid', 'session')).toBeUndefined()
  expect(digestToken(token)).toMatch(/^[a-f0-9]{64}$/)
})

it('limits IPs independently and allows attempts again after the window', () => {
  let now = Date.now()
  const throttle = createLoginLimiter(() => now)
  for (let index = 0; index < 20; index++) expect(throttle('192.0.2.1')).toBe(0)
  expect(throttle('192.0.2.1')).toBe(900)
  expect(throttle('192.0.2.2')).toBe(0)
  now += 900_000
  expect(throttle('192.0.2.1')).toBe(0)
})
