import { isIP } from 'node:net'
import type { Express, RequestHandler } from 'express'
import helmet from 'helmet'
import { createWindowCounter } from '../services/login-limiter.ts'
import { sendError } from '../utils/api-response.ts'

export function apiBudget(maximum: number): RequestHandler {
  const count = createWindowCounter(60_000, 4096)
  return (req, res, next) => {
    const retry = count(req.ip ?? 'unknown', maximum)
    if (!retry) return next()
    res.set('Retry-After', String(retry))
    sendError(res, 429, 'TOO_MANY_REQUESTS', 'Too many requests. Try again later.')
  }
}

export function applyPreviewSecurity(app: Express, port: number, origin: string, peers: string[] = []) {
  const hosted = peers.length > 0
  app.set('trust proxy', hosted ? (ip: string, hop: number) => hop === 0 && peers.includes(ip) : false)
  if (hosted) app.use((_req, res, next) => {
    res.once('finish', () => {
      if ([400, 401, 403, 429].includes(res.statusCode) || res.statusCode >= 500)
        console.warn(JSON.stringify({ event: 'request_denied_or_unavailable', status: res.statusCode }))
    })
    next()
  })
  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"], baseUri: ["'none'"], objectSrc: ["'none'"],
        frameAncestors: ["'none'"], formAction: ["'self'"], scriptSrc: ["'self'"],
        styleSrc: ["'self'"], styleSrcAttr: ["'unsafe-inline'"],
        imgSrc: ["'self'"], fontSrc: ["'self'"], connectSrc: ["'self'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
    // Only the hosted ingress terminates TLS.
    strictTransportSecurity: hosted ? { maxAge: 86400, includeSubDomains: false } : false,
  }))
  app.use((req, res, next) => {
    res.set({
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    })
    const host = req.headers.host
    if (hosted) {
      const client = req.headers['x-forwarded-for']
      const forwardedHost = req.headers['x-forwarded-host']
      const invalid = Object.keys(req.headers).some(name => name === 'forwarded' ||
        (name.startsWith('x-forwarded-') && !['x-forwarded-proto','x-forwarded-host','x-forwarded-for','x-forwarded-port'].includes(name)))
      if (invalid || req.headersDistinct.host?.length !== 1 || host !== new URL(origin).host ||
          !peers.includes(req.socket.remoteAddress ?? '') || req.headers['x-forwarded-proto'] !== 'https' ||
          (forwardedHost !== undefined && forwardedHost !== host) ||
          (req.headers['x-forwarded-port'] ?? '443') !== '443' ||
          typeof client !== 'string' || !isIP(client) || client.includes('%') || !req.secure) {
        return sendError(res, 400, 'INVALID_FORWARDING', 'Invalid ingress.')
      }
      return next()
    }
    if (req.socket.localAddress !== '127.0.0.1' || req.headersDistinct.host?.length !== 1 ||
        (host !== '127.0.0.1:' + port && host !== 'localhost:' + port)) {
      return sendError(res, 400, 'INVALID_HOST', 'Invalid request host.')
    }
    if (Object.keys(req.headers).some(name => name === 'forwarded' || name.startsWith('x-forwarded-'))) {
      return sendError(res, 400, 'INVALID_FORWARDING', 'Forwarded requests are not accepted.')
    }
    next()
  })
  // Separate, bounded per-peer budgets before parsers and database work.
  const auth = apiBudget(60)
  const admin = apiBudget(300)
  const catalog = apiBudget(180)
  app.use('/api', (req, res, next) => {
    const budget = /^\/v1\/auth(?:\/|$)/i.test(req.path) ? auth
      : /^\/v1\/admin(?:\/|$)/i.test(req.path) ? admin : catalog
    budget(req, res, next)
  })
  app.use('/api', (req, res, next) => {
    if ((req.headers.origin !== undefined && req.headers.origin !== origin) ||
        (req.method === 'OPTIONS' && req.headers['access-control-request-method'] !== undefined)) {
      return sendError(res, 403, 'CSRF_REJECTED', 'Cross-origin access is not allowed.')
    }
    next()
  })
}
