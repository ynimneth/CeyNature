# Database

The backend uses PostgreSQL with Prisma 7.10.1 and the `@prisma/adapter-pg` driver adapter. The connection string is read from the ignored root `.env` file; never commit or document its value.

## Safe local commands

```powershell
npm run db:validate
npm run db:generate
npx.cmd prisma migrate dev --name <reviewed-name> --config prisma.config.ts
npm run db:seed
```

The initial Phase 03 migration was applied only after a read-only `SELECT 1`, an empty public schema check and confirmation that `_prisma_migrations` did not exist. The seed is idempotent and inserts only draft tourism content plus business settings. It does not create customers, bookings, payments or supplier records.

The schema includes the Phase 03 content and future operational foundations: tours, destinations, experiences, itinerary days, blog posts, users, sessions, customers, inquiries, suppliers, quotations, bookings, payments, expenses, audit logs, business settings and notification jobs. No destructive migration or database reset was used.


## Phase 04G

Phase 04G measured 21 application tables, 24 foreign keys and zero orphans. Read-only schema comparison found no drift. See the [integrity report](DATABASE_INTEGRITY_REPORT.md) and [recovery runbook](BACKUP_AND_RECOVERY.md).
