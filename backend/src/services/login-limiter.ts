import { createHash } from 'node:crypto'

export function createWindowCounter(windowMs: number, limit: number, clock = Date.now) {
  const counters = new Map<string, { count: number; expires: number }>()
  let sweepAt = 0

  return (key: string, maximum: number) => {
    const now = clock()
    if (now >= sweepAt) {
      for (const [key, value] of counters) if (value.expires <= now) counters.delete(key)
      sweepAt = now + 60_000
    }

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

export function createLoginLimiter(clock = Date.now) {
  const count = createWindowCounter(15 * 60_000, 20_000, clock)
  return (ip?: string, email?: string) => email
    ? count('email:' + createHash('sha256').update(email).digest('hex'), 5)
    : count('ip:' + ip, 20)
}
