import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { RequestHandler } from 'express'
import { z } from 'zod'

const asset = z.string().regex(/^assets\/(?:[\w-]+-[\w-]{8}\.(?:js|css|png)|lk-[a-z-]+-(?:720|1440|2048)-[\w-]{8}\.webp)$/)
const manifestSchema = z.record(z.string(), z.object({
  file: asset,
  css: z.array(asset).optional(),
  assets: z.array(asset).optional(),
}))

// Match the current React route tree. Only the shell is public here.
// Authorization and record lookup remain exclusively on the API.
const pages = [
  /^\/(?:about|contact|tailor-made|terms|privacy|cancellation)?$/,
  /^\/(?:tours|destinations|experiences|blog)(?:\/[\w-]+)?$/,
  /^\/admin(?:\/(?:login|activate|password|business))?$/,
  /^\/admin\/(?:tours|destinations|experiences|journal)(?:\/[\w-]+(?:\/(?:edit|preview))?)?$/,
  /^\/admin\/(?:media|users)(?:\/[\w-]+(?:\/edit)?)?$/,
  /^\/admin\/(?:audit-logs|customers|inquiries|follow-ups|suppliers)(?:\/[\w-]+)?$/,
]

export function productionFrontend(): RequestHandler {
  const root = fileURLToPath(new URL('../../frontend/dist', import.meta.url))
  for (const directory of [join(root, '..'), root, join(root, '.vite'), join(root, 'assets')]) {
    const info = lstatSync(directory)
    if (!info.isDirectory() || info.isSymbolicLink()) throw new Error('Invalid frontend directory')
  }
  function read(name: string) {
    const path = join(root, name)
    if (!lstatSync(path).isFile()) throw new Error('Invalid frontend file')
    return readFileSync(path)
  }

  // Snapshot the small build at startup. No request path reaches the filesystem.
  const manifest = manifestSchema.parse(JSON.parse(read('.vite/manifest.json').toString()))
  const html = read('index.html')
  if (!manifest['index.html'] || !html.includes('/' + manifest['index.html'].file)) {
    throw new Error('Frontend entry and manifest do not match')
  }
  const files = new Map<string, Buffer>()
  for (const entry of Object.values(manifest)) {
    for (const name of [entry.file, ...entry.css ?? [], ...entry.assets ?? []]) {
      files.set('/' + name, read(name))
    }
  }

  return (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    const bytes = files.get(req.path)
    if (bytes) {
      res.type(req.path.slice(req.path.lastIndexOf('.'))).send(bytes)
      return
    }
    const path = req.path.replace(/\/$/, '') || '/'
    if (!pages.some(pattern => pattern.test(path))) return next()
    res.type('html').send(html)
  }
}
