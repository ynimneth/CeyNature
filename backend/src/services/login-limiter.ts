import { createHash } from 'node:crypto'

export function createLoginLimiter(clock = Date.now) {
  const windowMs = 15 * 60_000
  const limit = 20_000
  const counters = new Map<string, { count: number; expires: number }>()
  let sweepAt = 0

  return (ip?: string, email?: string) => {
    const now = clock()
    if (now >= sweepAt) {
      for (const [key, value] of counters) if (value.expires <= now) counters.delete(key)
      sweepAt = now + 60_000
    }

    const key = email ? 'email:' + createHash('sha256').update(email).digest('hex') : 'ip:' + ip
    const maximum = email ? 5 : 20
    const counter = counters.get(key)
    if (counter && counter.expires > now) {
      if (counter.count >= maximum) return Math.ceil((counter.expires - now) / 1000)
      counter.count++
      return 0
    }
    if (!counter && counters.size >= limit) return 60
    counters.set(key, { count: 1, expires: now + windowMs })
    return 0
  }
}
