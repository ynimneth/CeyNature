import { createApp } from './app.ts'
import { env } from './config/env.ts'
import { disconnectPrisma } from './services/prisma.ts'

const app = createApp()
const server = app.listen(env.PORT, () => {
  console.log(`Ceynature Tours API listening on http://localhost:${env.PORT}`)
})

const shutdown = async (signal: string) => {
  console.log(`Received ${signal}; shutting down.`)
  await disconnectPrisma()
  server.close(() => process.exit(0))
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
