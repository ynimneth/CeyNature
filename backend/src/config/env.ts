import { isIPv4 } from 'node:net'
import { z } from 'zod'

// Only source commands may load the local development file. Compiled startup
// must never inherit it, even when NODE_ENV was accidentally omitted.
if (import.meta.url.endsWith('.ts') && process.env.NODE_ENV !== 'production') {
  await import('dotenv/config')
}

export const isLoopback = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  FRONTEND_ORIGIN: z.url().refine(value => {
    if (!URL.canParse(value)) return false
    const url = new URL(value)
    return url.origin === value && (url.protocol === 'https:' || (url.protocol === 'http:' && isLoopback(url.hostname)))
  }).default('http://localhost:5173'),
  PRELAUNCH_MODE: z.string().default('true').transform((value) => value !== 'false'),
  DATABASE_URL: z.url().refine(value => /^postgres(?:ql)?:\/\//.test(value)).optional(),
  MEDIA_STORAGE_DIR: z.string().trim().min(1).default('.media-storage'),
  MEDIA_MAX_UPLOAD_BYTES: z.coerce.number().int().min(1024).max(10485760).default(10485760),
  MEDIA_MAX_IMAGE_PIXELS: z.coerce.number().int().min(1024).max(32000000).default(32000000),
  MEDIA_STORAGE_MAX_BYTES: z.coerce.number().int().min(1048576).max(10000000000).default(536870912),
}).refine(config => config.NODE_ENV !== 'production'
  || (config.FRONTEND_ORIGIN.startsWith('https://') && Boolean(config.DATABASE_URL)),
  { message: 'Production requires an HTTPS FRONTEND_ORIGIN and DATABASE_URL.' })

// No external listener, forwarded-header topology or remote DB is approved.
const production = z.object({
  NODE_ENV: z.literal('production'),
  DEPLOYMENT_MODE: z.literal('local-preview'),
  TRUST_PROXY: z.literal('false'),
  PORT: z.string().regex(/^[1-9]\d{0,4}$/),
  PRELAUNCH_MODE: z.literal('true'),
  FRONTEND_ORIGIN: z.url().refine(value => {
    const url = URL.parse(value)
    return url && url.protocol === 'https:' && url.origin === value && url.port !== '0'
      && url.hostname.length <= 253
      && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(url.hostname)
      && !url.hostname.endsWith('.localhost')
  }),
  DATABASE_URL: z.url().refine(value => {
    const url = URL.parse(value)
    return url && isLoopback(url.hostname) && url.pathname === '/ceynature_auth_test_phase04b'
      && url.port !== '0' && !/[?#\s\\]/.test(value) && !/%(?![a-f\d]{2})/i.test(value)
      && Boolean(url.username && url.password)
  }),
})

const hosted = production.extend({
  DEPLOYMENT_MODE: z.literal('hosted'),
  TRUST_PROXY: z.literal('explicit'),
  TRUSTED_PROXY_IPS: z.string().transform(value => value.split(',')).refine(ips =>
    ips.length <= 32 && ips.every(ip => isIPv4(ip) && !ip.startsWith('0.'))),
  FRONTEND_ORIGIN: z.literal('https://ceynaturetours.com'),
  MEDIA_STORAGE_DIR: z.literal('/var/data/ceynature-private'),
  DATABASE_URL: z.string().regex(/^postgresql:\/\/ceynature_runtime:(?:[a-zA-Z0-9._~-]|%[a-fA-F0-9]{2})+@ep-[a-z0-9-]+(?:\.[a-z0-9-]+)+\.neon\.tech:5432\/ceynature_production$/),
  PRODUCTION_DB_HOST: z.string().min(1),
}).refine(value => URL.parse(value.DATABASE_URL)?.hostname === value.PRODUCTION_DB_HOST
  && !value.PRODUCTION_DB_HOST.includes('-pooler.'))

export function parseEnvironment(input: NodeJS.ProcessEnv) {
  if (input.DEPLOYMENT_MODE === 'hosted') {
    const config = hosted.parse(input)
    return { ...envSchema.parse(input), proxies: config.TRUSTED_PROXY_IPS }
  }
  if (input.NODE_ENV === 'production' || input.DEPLOYMENT_MODE !== undefined || input.TRUST_PROXY !== undefined) {
    if (!production.safeParse(input).success) throw new Error('Invalid local production configuration.')
  }
  return { ...envSchema.parse(input), proxies: [] as string[] }
}

function loadEnvironment() {
  try {
    return parseEnvironment(process.env)
  } catch {
    throw new Error('Invalid environment. Check NODE_ENV, DEPLOYMENT_MODE, TRUST_PROXY, PORT, FRONTEND_ORIGIN, PRELAUNCH_MODE and DATABASE_URL.')
  }
}
export const env = loadEnvironment()
export const localHttp = env.NODE_ENV !== 'production' && env.FRONTEND_ORIGIN.startsWith('http://')
export const trustedOrigins = new Set([
  env.FRONTEND_ORIGIN,
  ...(localHttp ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
])
