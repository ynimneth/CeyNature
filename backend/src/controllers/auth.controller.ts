import type { CookieOptions, Request } from 'express'
import type { AuthRepository } from '../repositories/auth.repository.ts'
import { createAuthService, readSessionToken, sessionLifetime, validCsrf } from '../services/auth.service.ts'
import { createLoginLimiter } from '../services/login-limiter.ts'
import { loginSchema } from '../validators/auth.validators.ts'
import { sendError, sendSuccess } from '../utils/api-response.ts'
import { isLoopback } from '../config/env.ts'
import type { RequestHandler } from 'express'

export function createAuthController(repository: AuthRepository, localHttp: boolean, clock = Date.now) {
  const service = createAuthService(repository, clock)
  const throttle = createLoginLimiter(clock)
  function cookie(request: Request) {
    const secure = !localHttp || !isLoopback(request.hostname)
    const name = secure ? '__Host-ceynature_session' : 'ceynature_session'
    const options: CookieOptions = { secure, httpOnly: true, sameSite: 'lax', path: '/' }
    return { name, options }
  }
  const token = (request: Request) => readSessionToken(request.get('Cookie'), cookie(request).name)
  const authenticate = (request: Request) => service.authenticate(token(request))

  const login: RequestHandler = async (request, response) => {
    if (!request.is('application/json') || request.get('X-Auth-Intent') !== 'login') {
      sendError(response, 403, 'CSRF_REJECTED', 'Request verification failed.')
      return
    }
    const sendThrottled = (seconds: number) => {
      response.set('Retry-After', String(seconds))
      sendError(response, 429, 'TOO_MANY_ATTEMPTS', 'Too many attempts. Try again later.')
    }
    const ipRetry = throttle(request.ip)
    if (ipRetry) return sendThrottled(ipRetry)
    const input = loginSchema.safeParse(request.body)
    if (!input.success) {
      sendError(response, 400, 'VALIDATION_ERROR', 'Enter a valid email and password.')
      return
    }
    const { email, password } = input.data
    const accountRetry = throttle(undefined, email)
    if (accountRetry) return sendThrottled(accountRetry)
    const session = await service.login(email, password, token(request))
    if (!session) {
      sendError(response, 401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.')
      return
    }
    const { name, options } = cookie(request)
    response.cookie(name, session.token, { ...options, maxAge: sessionLifetime })
    sendSuccess(response, session.user)
  }

  const me: RequestHandler = (request, response) => {
    sendSuccess(response, request.auth!.user)
  }
  const csrf: RequestHandler = (request, response) => {
    sendSuccess(response, { token: request.auth!.csrf })
  }

  const logout: RequestHandler = async (request, response) => {
    const session = await authenticate(request)
    const finish = () => {
      const { name, options } = cookie(request)
      response.clearCookie(name, options)
      sendSuccess(response, { signedOut: true })
    }
    if (!session) return finish()
    if (!validCsrf(session.csrf, request.get('X-CSRF-Token'))) {
      sendError(response, 403, 'CSRF_REJECTED', 'Request verification failed.')
      return
    }
    await service.logout(session)
    finish()
  }

  return { authenticate, login, me, csrf, logout }
}
