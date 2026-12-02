import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { createAuthRepository } from '../repositories/auth.repository.ts'
import { disconnectPrisma } from '../services/prisma.ts'
import { hashPassword } from '../services/password.ts'
import { ownerSchema } from '../validators/auth.validators.ts'

async function bootstrap() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.argv.length !== 3) {
    console.error('Run owner bootstrap in an interactive terminal without arguments.')
    process.exitCode = 1
    return
  }

  let hidden = false
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk)
      done()
    },
  })
  const terminal = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 })
  const cancellation = new AbortController()
  terminal.on('SIGINT', () => cancellation.abort())
  terminal.on('close', () => cancellation.abort())
  const question = (label: string) => terminal.question(label, { signal: cancellation.signal })
  const secret = async (label: string) => {
    process.stdout.write(label)
    hidden = true
    try {
      return await question('')
    } finally {
      hidden = false
      process.stdout.write('\n')
    }
  }

  try {
    const name = await question('Full name: ')
    const email = await question('Email: ')
    const password = await secret('Password (15–128 characters, hidden): ')
    const confirmation = await secret('Confirm password (hidden): ')
    const input = ownerSchema.safeParse({ name, email, password })
    if (!input.success || password !== confirmation) {
      console.error('Enter a valid name, email and matching passwords of the required length.')
      process.exitCode = 1
      return
    }
    const created = await createAuthRepository().bootstrap({
      name: input.data.name, email: input.data.email, passwordHash: await hashPassword(input.data.password),
    })
    console.log(created ? 'Owner account created.' : 'An owner account already exists.')
    if (!created) process.exitCode = 1
  } finally {
    terminal.close()
  }
}

try {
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
