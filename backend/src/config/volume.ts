import { accessSync, constants, lstatSync, readFileSync, realpathSync, statfsSync } from 'node:fs'
import { env } from './env.ts'

export function checkVolume() {
  if (!env.proxies.length) return
  const path = env.MEDIA_STORAGE_DIR
  const info = lstatSync(path)
  const mounted = readFileSync('/proc/self/mountinfo', 'utf8').split('\n')
    .some(line => line.split(' ')[4] === '/var/data')
  if (!mounted || realpathSync(path) !== path || !info.isDirectory() ||
      info.uid !== process.getuid?.() || (info.mode & 0o077) !== 0 || !statfsSync(path).bavail) {
    throw new Error('Private storage unavailable')
  }
  accessSync(path, constants.R_OK | constants.W_OK | constants.X_OK)
}
