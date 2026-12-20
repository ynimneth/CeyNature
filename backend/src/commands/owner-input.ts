import { createInterface } from 'node:readline/promises'
import { PassThrough, Writable } from 'node:stream'
import { ownerSchema } from '../validators/auth.validators.ts'

// This module performs no hashing or persistence. Release the console before
// returning validated details to the command.
export async function readOwnerInput(manual: boolean) {
  const { stdin, stdout } = process
  if (!stdin.isTTY || !stdout.isTTY) throw new Error('Interactive terminal required')
  const wasRaw = stdin.isRaw
  const wasFlowing = stdin.readableFlowing
  let hidden = false
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) stdout.write(chunk)
      done()
    },
  })
  // Keep readline's lazy keypress decoder off the shared console stream.
  const inputStream = new PassThrough()
  const terminal = createInterface({ input: inputStream, output, terminal: true, historySize: 0 })
  const cancellation = new AbortController()
  const cancel = () => cancellation.abort()
  terminal.once('SIGINT', cancel)
  terminal.once('close', cancel)
  terminal.once('error', cancel)
  stdin.once('error', cancel)
  const question = (label: string) => terminal.question(label, { signal: cancellation.signal })
  const secret = async (label: string) => {
    hidden = true
    try {
      stdout.write(label)
      return await question('')
    } finally {
      hidden = false
      stdout.write('\n')
    }
  }

  try {
    stdin.setRawMode(true)
    stdin.pipe(inputStream)
    if (manual && await question('Type CREATE to approve one synthetic OWNER and its audit entry, or Enter to cancel: ') !== 'CREATE') {
      return { error: 'Owner creation cancelled.', cancelled: true } as const
    }
    const name = await question('Full name: ')
    if (!ownerSchema.shape.name.safeParse(name).success) {
      return { error: 'Enter a full name of 1 to 120 characters.' } as const
    }
    const email = await question('Email: ')
    const address = ownerSchema.shape.email.safeParse(email)
    if (!address.success) return { error: 'Enter a valid email address.' } as const
    if (manual && !address.data.endsWith('.test')) {
      return { error: 'Use a fictional address ending in .test for local testing.' } as const
    }
    const password = await secret('Password (15-128 characters, hidden): ')
    const input = ownerSchema.safeParse({ name, email, password })
    if (!input.success) return { error: 'Use a password of 15 to 128 characters.' } as const
    if (password !== await secret('Confirm password (hidden): ')) {
      return { error: 'Passwords do not match.' } as const
    }
    return { data: input.data } as const
  } catch (error) {
    if (!cancellation.signal.aborted) throw error
    return { error: 'Owner creation cancelled.', cancelled: true } as const
  } finally {
    stdin.unpipe(inputStream)
    stdin.off('error', cancel)
    terminal.off('SIGINT', cancel)
    terminal.off('close', cancel)
    terminal.off('error', cancel)
    terminal.close()
    inputStream.destroy()
    output.destroy()
    if (stdin.isRaw !== wasRaw) stdin.setRawMode(wasRaw)
    if (wasFlowing) stdin.resume()
  }
}
