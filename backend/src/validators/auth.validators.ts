import { z } from 'zod'

const email = z.string().trim().toLowerCase().max(254).pipe(z.email())
const passwordLength = (value: string) => Array.from(value).length
const password = z.string().min(1).refine(value => passwordLength(value) <= 128)
export const loginSchema = z.strictObject({ email, password })
export const ownerSchema = loginSchema.extend({
  name: z.string().trim().min(1).max(120),
  password: password.refine(value => passwordLength(value) >= 15),
})
