import { env } from '../config/env.ts'
import { createAuthRepository } from '../repositories/auth.repository.ts'
import { disconnectPrisma } from '../services/prisma.ts'
import { hashPassword } from '../services/password.ts'
import { readOwnerInput } from './owner-input.ts'

async function bootstrap() {
  const manual = process.argv.length === 4 && process.argv[3] === '--manual'
  if (!process.stdin.isTTY || !process.stdout.isTTY || (!manual && process.argv.length !== 3)) {
    console.error('Run owner bootstrap in an interactive terminal without credentials as arguments.')
    process.exitCode = 1
    return
  }

  const input = await readOwnerInput(manual)
  if (!input.data) {
    console.error(input.error)
    process.exitCode = 'cancelled' in input ? 2 : 1
    return
  }
  const created = await createAuthRepository().bootstrap({
    name: input.data.name, email: input.data.email, passwordHash: await hashPassword(input.data.password),
  })
  console.log(created ? 'Owner account created.' : 'An owner account already exists.')
  if (!created) process.exitCode = 1
}

try {
  if (env.proxies.length && (process.argv[2] !== 'bootstrap' || process.argv.length !== 3 ||
      process.env.CONFIRM_EMPTY_PRODUCTION !== 'ceynature_production')) throw new Error('Hosted command disabled')
  if (process.argv[2] === 'bootstrap') {
    await bootstrap()
  } else if (process.argv[2] === 'cleanup' && process.argv.length === 3) {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60_000)
    const { count } = await createAuthRepository().cleanup(cutoff)
    console.log('Expired sessions removed:', count)
  } else {
    process.exitCode = 1
  }
} catch {
  console.error('Admin command could not be completed.')
  process.exitCode = 1
} finally {
  await disconnectPrisma()
}
