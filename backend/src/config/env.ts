import 'dotenv/config'
import { z } from 'zod'

export const isLoopback = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host)

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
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

const config = envSchema.safeParse(process.env)
if (!config.success) {
  throw new Error('Invalid application environment configuration. Check NODE_ENV, PORT, FRONTEND_ORIGIN and DATABASE_URL.')
}
export const env = config.data
export const localHttp = env.NODE_ENV !== 'production' && env.FRONTEND_ORIGIN.startsWith('http://')
export const trustedOrigins = new Set([
  env.FRONTEND_ORIGIN,
  ...(localHttp ? ['http://localhost:5173', 'http://127.0.0.1:5173'] : []),
])
