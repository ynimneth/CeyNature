import 'dotenv/config'
import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
  PRELAUNCH_MODE: z.string().default('true').transform((value) => value !== 'false'),
  DATABASE_URL: z.string().url().optional(),
})

export const env = envSchema.parse(process.env)
