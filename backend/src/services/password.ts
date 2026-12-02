import { randomBytes } from 'node:crypto'
import { argon2id, hash, verify } from 'argon2'

export const hashPassword = (password: string) =>
  hash(password, { type: argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 })

let dummyHash: Promise<string> | undefined

export async function verifyPassword(password: string, passwordHash?: string) {
  dummyHash ??= hashPassword(randomBytes(32).toString('hex'))
  const fallback = await dummyHash
  return verify(passwordHash ?? fallback, password)
}
