import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'backend/prisma/schema.prisma',
  migrations: {
    path: 'backend/prisma/migrations',
  },
  datasource: {
    // A local-only placeholder keeps `generate` and `validate` independent of PostgreSQL.
    // Runtime database access still requires DATABASE_URL through the backend environment.
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/ceynature_db',
  },
})
