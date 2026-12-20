import { ledgerQuery, verifyLedger } from '../config/ledger.ts'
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

  const adapter = new PrismaPg({
    connectionString: env.DATABASE_URL,
    ...(env.proxies.length && { ssl: { rejectUnauthorized: true, servername: new URL(env.DATABASE_URL).hostname } }),
    ...(env.NODE_ENV === 'production' && {
      connectionTimeoutMillis: 2500,
      max: 3,
      // pg-pool awaits onConnect before releasing each new connection to Prisma.
      async onConnect(client) {
        if (env.proxies.length) {
          const identity = await client.query(`
            SELECT (current_database() = 'ceynature_production' AND current_schema() = 'public'
              AND current_user = 'ceynature_runtime' AND session_user = current_user
              AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
              AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member = r.oid)
              AND NOT has_schema_privilege('public','CREATE')
              AND NOT has_database_privilege(current_database(),'CREATE')
              AND NOT has_table_privilege('public._prisma_migrations','INSERT,UPDATE,DELETE,TRUNCATE')
              AND NOT has_table_privilege('public."AuditLog"','UPDATE,DELETE,TRUNCATE')
              AND NOT EXISTS (SELECT FROM pg_tables WHERE schemaname='public' AND tableowner=current_user)
            ) AS approved FROM pg_roles r WHERE rolname=current_user`)
          if (identity.rows[0]?.approved !== true) throw new Error('Unexpected hosted database identity')
          verifyLedger((await client.query(ledgerQuery)).rows)
          return
        }
        const result = await client.query(`
          SELECT (current_database() = 'ceynature_auth_test_phase04b' AND current_schema() = 'public'
            AND (inet_server_addr() <<= inet '127.0.0.0/8' OR inet_server_addr() = inet '::1')) AS approved`)
        if (result.rows[0]?.approved !== true) throw new Error('Unexpected database target')
      },
    }),
  })
  prismaClient = new PrismaClient({ adapter })
  return prismaClient
}

export const disconnectPrisma = async (): Promise<void> => {
  if (!prismaClient) return
  await prismaClient.$disconnect()
  prismaClient = undefined
}
