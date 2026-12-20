async function start() {
  // Configuration can throw while loading the module. Keep imports inside
  // the startup boundary so Node does not print raw paths or error details.
  const { env } = await import('./config/env.ts')
  const production = env.NODE_ENV === 'production'
  if (import.meta.url.endsWith('.js') && !production) {
    throw new Error('Compiled entry requires production mode')
  }
  const { createApp } = await import('./app.ts')
  const { disconnectPrisma } = await import('./services/prisma.ts')
  const { checkVolume } = await import('./config/volume.ts')
  checkVolume()
  const app = createApp()
  const server = app.listen({ port: env.PORT, host: env.proxies.length ? '0.0.0.0' : production ? '127.0.0.1' : undefined }, () => {
    console.log(`Ceynature Tours listening on port ${env.PORT}${production && !env.proxies.length ? ' (loopback only)' : ''}`)
  })
  server.on('error', () => {
    console.error('HTTP listener failed. Check the configured port.')
    process.exitCode = 1
  })

  let stopping = false
  function shutdown() {
    if (stopping) return
    stopping = true
    const deadline = setTimeout(() => process.exit(1), 15000)
    deadline.unref()
    server.close(async error => {
      try {
        await disconnectPrisma()
        if (error) process.exitCode = 1
      } catch {
        console.error('Database disconnect failed.')
        process.exitCode = 1
      }
    })
  }
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
}

try {
  await start()
} catch {
  console.error('Startup failed. Check production mode, frontend build and runtime configuration.')
  process.exitCode = 1
}
