import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.ts'
import { env } from '../config/env.ts'

let prismaClient: PrismaClient | undefined

/**
 * Creates the Prisma 7 client only when a database operation is requested.
 * This preserves Phase 01's no-database local development workflow.
 */
export const getPrismaClient = (): PrismaClient => {
  if (prismaClient) {
    return prismaClient
  }

  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required before using Prisma database services.')
  }

  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL })
  prismaClient = new PrismaClient({ adapter })
  return prismaClient
}

export const disconnectPrisma = async (): Promise<void> => {
  if (!prismaClient) return
  await prismaClient.$disconnect()
  prismaClient = undefined
}
