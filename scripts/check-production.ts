// Independent, loopback-only smoke test. No PostgreSQL service or credentials.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { get } from 'node:http'
import { readdir, readFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:net'

async function listen(server: Server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert(address && typeof address === 'object')
  return address.port
}

const marker = randomBytes(16).toString('hex')
const invalid = spawnSync(process.execPath, ['backend/dist/server.js'], {
  env: { SystemRoot: process.env.SystemRoot, NODE_ENV: 'production', DATABASE_URL: marker },
  encoding: 'utf8', windowsHide: true, timeout: 10000,
})
assert(invalid.status === 1 && !invalid.stdout && invalid.stderr.trim() ===
  'Startup failed. Check production mode, frontend build and runtime configuration.',
  'Invalid startup must fail with only the fixed diagnostic')

const portProbe = createServer()
const port = await listen(portProbe)
portProbe.close()
let attempts = 0
const refusal = createServer(socket => {
  attempts++
  socket.destroy()
})
const unavailable = await listen(refusal)
const base = 'http://127.0.0.1:' + port
const child = spawn(process.execPath, ['backend/dist/server.js'], {
  windowsHide: true,
  env: {
    SystemRoot: process.env.SystemRoot, PATH: process.env.PATH,
    NODE_ENV: 'production', PORT: String(port), PRELAUNCH_MODE: 'true',
    DEPLOYMENT_MODE: 'local-preview', TRUST_PROXY: 'false',
    FRONTEND_ORIGIN: 'https://preview.invalid',
    DATABASE_URL: 'postgresql://probe:' + randomBytes(16).toString('hex') +
      '@127.0.0.1:' + unavailable + '/ceynature_auth_test_phase04b',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let unexpectedLog = false
child.stderr.on('data', () => { unexpectedLog = true })
child.stdout.on('data', chunk => {
  if (String(chunk).trim() !== 'Ceynature Tours listening on port ' + port + ' (loopback only)') unexpectedLog = true
})
const exited = once(child, 'exit')
const stop = () => {
  child.kill()
  refusal.close()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)

async function check(path: string, status: number, type: string, init?: RequestInit) {
  const response = await fetch(base + path, { ...init, redirect: 'manual', signal: AbortSignal.timeout(6000) })
  assert.equal(response.status, status, path)
  assert(response.headers.get('content-type')?.includes(type), path)
  assert(response.headers.get('cache-control')?.includes('no-store'), path)
  assert(response.headers.get('x-robots-tag')?.includes('noindex'), path)
  assert.equal(response.headers.get('x-frame-options'), 'DENY')
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(response.headers.get('permissions-policy'), 'camera=(), microphone=(), geolocation=(), payment=(), usb=()')
  assert(!response.headers.has('strict-transport-security'))
  const policy = response.headers.get('content-security-policy') ?? ''
  for (const directive of ["frame-ancestors 'none'", "script-src 'self'", "connect-src 'self'", "base-uri 'none'",
    "default-src 'none'", "style-src 'self'", "style-src-attr 'unsafe-inline'", "object-src 'none'",
    "form-action 'self'", "img-src 'self'", "font-src 'self'"]) {
    assert(policy.split(';').includes(directive))
  }
  assert(!response.headers.has('access-control-allow-origin'))
  assert(!response.headers.has('access-control-allow-credentials'))
  return response
}

try {
  const started = await Promise.race([once(child.stdout, 'data'), exited])
  assert(String(started[0]).includes('loopback only'), 'Compiled server failed to start')
  const html = await readFile('frontend/dist/index.html', 'utf8')
  const pages = ['/', '/tours', '/tours/sri-lanka-classic-journey', '/destinations', '/destinations/ella',
    '/experiences', '/experiences/wildlife-safaris', '/blog', '/blog/responsible-wildlife-travel-in-sri-lanka',
    '/about', '/contact', '/privacy', '/terms', '/cancellation', '/tailor-made', '/admin', '/admin/login',
    '/admin/activate', '/admin/tours/new', '/admin/business', '/admin/suppliers', '/admin/media']
  for (const path of pages) assert.equal(await (await check(path, 200, 'text/html')).text(), html)
  const files = await readdir('frontend/dist/assets')
  for (const file of files) {
    const path = '/assets/' + file
    const type = file.endsWith('.css') ? 'text/css' : file.endsWith('.png') ? 'image/png'
      : file.endsWith('.webp') ? 'image/webp' : 'javascript'
    const result = await check(path, 200, type)
    const bytes = Buffer.from(await result.arrayBuffer())
    assert(bytes.equals(await readFile('frontend/dist' + path)))
    if (type === 'javascript') {
      assert(!/(?:localhost|127\.0\.0\.1):4000|postgres(?:ql)?:\/\/|DATABASE_URL|sourceMappingURL|\.pdf\b/i.test(bytes.toString()))
    }
  }
  const misses = ['/api/v1/missing', '/api/tours', '/assets/missing.js', '/assets/file.map', '/.vite/manifest.json',
    '/.env', '/.git/config', '/package.json', '/backend/src/server.ts', '/backend/prisma/schema.prisma',
    '/.media-storage/private.webp', '/docs/DECISIONS.md', '/backup.sql', '/assets-review/review.pdf',
    '/admin/users/file.js', '/tours/file.pdf', '/unknown']
  for (const path of misses) {
    const response = await check(path, 404, 'application/json')
    assert.equal((await response.json()).error.code, 'NOT_FOUND')
  }
  for (const path of ['/auth/me', '/admin/dashboard', '/admin/customers', '/admin/suppliers',
    '/admin/media', '/admin/media/00000000-0000-4000-8000-000000000000/image']) {
    await check('/api/v1' + path, 401, 'application/json')
  }
  const actions = ['inquiries', 'customers', 'quotes', 'quotations', 'bookings', 'payments', 'reservations',
    'deposits', 'messages', 'email', 'whatsapp']
  for (const action of actions) {
    await check('/api/v1/' + action, 404, 'application/json', { method: 'POST' })
  }
  for (const action of ['customers', 'inquiries', 'suppliers']) {
    await check('/api/v1/admin/' + action, 401, 'application/json', { method: 'POST' })
  }
  const malformed = await check('/api/v1/auth/login', 400, 'application/json', {
    method: 'POST', headers: { Origin: 'https://preview.invalid', 'Content-Type': 'application/json' },
    body: '{"password":"' + marker,
  })
  assert((await malformed.text()) === JSON.stringify({
    success: false, error: { code: 'INVALID_REQUEST_BODY', message: 'The request body could not be accepted.' },
  }), 'Malformed body was not safely redacted')
  const rejected = await check('/api/v1/auth/login', 403, 'application/json', {
    method: 'POST', headers: { Origin: 'https://untrusted.invalid' },
  })
  assert(!rejected.headers.has('access-control-allow-origin'))
  const endpoint = '/api/v1/auth/me'
  for (const [name, value] of Object.entries({
    'X-Forwarded-Host': 'preview.invalid', 'X-Forwarded-Proto': 'https',
    'X-Forwarded-For': '192.0.2.1', Forwarded: 'for=192.0.2.2;proto=https',
  })) {
    await check(endpoint, 400, 'application/json', { headers: { [name]: value } })
  }
  const hostStatus = await new Promise<number | undefined>((resolve, reject) => {
    get(base + endpoint, { headers: { Host: 'untrusted.invalid' } }, response => {
      response.resume()
      resolve(response.statusCode)
    }).on('error', reject)
  })
  assert.equal(hostStatus, 400)
  await check(endpoint, 403, 'application/json', {
    method: 'OPTIONS', headers: { Origin: 'https://untrusted.invalid', 'Access-Control-Request-Method': 'GET' },
  })
  await check(endpoint, 403, 'application/json', { headers: { Origin: 'null' } })
  await check(endpoint, 401, 'application/json', { headers: { Origin: 'https://preview.invalid' } })
  await check('/api/v1/auth/login', 403, 'application/json', { method: 'POST' })
  const health = await (await check('/api/v1/health', 200, 'application/json')).json()
  assert.deepEqual(Object.keys(health).sort(), ['prelaunch', 'service', 'status', 'timestamp'])
  assert(health.prelaunch === true && health.status === 'ok' && health.service === 'ceynature-tours-api')
  assert(new Date(health.timestamp).toISOString() === health.timestamp)
  assert.equal(attempts, 0)
  const ready = await (await check('/api/v1/health/ready', 503, 'application/json')).json()
  assert.deepEqual(ready, { status: 'unavailable', database: 'unavailable', prelaunch: true })
  assert(attempts > 0)
  const catalog = await check('/api/v1/tours', 503, 'application/json')
  assert.deepEqual(await catalog.json(), {
    success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'The data service is temporarily unavailable.' },
  })
  assert(!unexpectedLog, 'Unexpected production output during smoke check')
  console.log('Passed:', pages.length, 'shells,', files.length, 'assets,', misses.length,
    'misses, 6 protected reads, 3 protected writes,', actions.length, 'public POST denials, redaction, Host, forwarding, headers, Origin, health and unavailable readiness')
  if (process.argv.includes('--preview')) {
    console.log('Database unavailable by design. Local preview:', base)
    await exited
  }
} finally {
  stop()
}
