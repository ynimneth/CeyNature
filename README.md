# Ceynature Tours

Prelaunch foundation for Ceynature Tours — Sri Lanka Private Journeys. The prelaunch application provides a React/Vite frontend, an Express/TypeScript API, database-backed public draft content, Tailwind brand tokens, and Prisma 7 PostgreSQL integration. Commercial inquiries, bookings, payments, and real email are disabled.

## Requirements

- Node.js 22.18+ on the 22.x line, or a supported release of Node.js 24 or later. Verified on Windows with Node.js 26.13.1.
- npm 10+ (npm 11.20.0 verified)
- PostgreSQL is required for the database-backed API and optional for frontend-only work.

## Windows PowerShell setup

```powershell
npm.cmd install
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
```

Run the frontend in one terminal:

```powershell
npm.cmd run dev:frontend
```

Run the backend in a second terminal:

```powershell
npm.cmd run dev:backend
```

The frontend runs at `http://localhost:5173`. The API is at `http://localhost:4000/api/v1`; readiness is `http://localhost:4000/api/v1/health/ready`.

## Admin sign-in

For a fresh database with all existing migrations applied, run `npm.cmd run admin:bootstrap` in an interactive PowerShell terminal from the repository root. Enter your name, email and hidden passphrase when prompted. Start both development servers and open [Admin Portal](http://localhost:5173/admin/login). See [authentication setup and API documentation](docs/AUTHENTICATION.md) for the exact setup steps, session behavior and security settings.

After signing in, the [admin dashboard](http://localhost:5173/admin) shows current PostgreSQL content counts and the server's PRELAUNCH state. Owners can also see a short administrative activity summary. See the [admin guide](docs/ADMIN_GUIDE.md) and [dashboard API contract](docs/API.md#admin-dashboard).

Open [Tour management](http://localhost:5173/admin/tours) for drafts, itineraries and protected previews. See the [workflow and API guide](docs/TOUR_MANAGEMENT.md).

Use [Destinations](http://localhost:5173/admin/destinations), [Experiences](http://localhost:5173/admin/experiences) and [Travel Journal](http://localhost:5173/admin/journal) for private drafts and saved previews. See the [admin guide](docs/ADMIN_GUIDE.md) and [content API](docs/API.md#phase-04e-content-management).

Phase 04F adds [Media library](http://localhost:5173/admin/media), [User management](http://localhost:5173/admin/users) and [Audit logs](http://localhost:5173/admin/audit-logs). See [private media storage](docs/MEDIA_STORAGE.md) and the [account setup workflow](docs/USER_MANAGEMENT.md).

## Validation

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Generate and validate the Prisma client without connecting to PostgreSQL:

```powershell
npm.cmd run db:generate
npm.cmd run db:validate
```

Check migration history against the configured local development database:

```powershell
npx.cmd prisma migrate status --config prisma.config.ts
```

Phase 04A extends the existing administration tables. Confirm the target and take a verified backup before applying reviewed pending migrations with `npx.cmd prisma migrate deploy --config prisma.config.ts`, then regenerate the client and check migration status. See the [Phase 04 audit and recovery procedure](docs/PHASE_04_AUDIT.md) and [implementation plan](docs/PHASE_04_IMPLEMENTATION_PLAN.md).

For a fresh local development database, populate draft content with `npm.cmd run db:seed` after applying migrations.

The Prisma 7 config is in `prisma.config.ts`, and the generated client is written to `backend/src/generated/prisma/`. The owner-configured `.env` supplies `DATABASE_URL`; it is never overwritten by the setup commands. The initial migration was applied only after a read-only database check, and the idempotent seed contains draft tourism content only.

## Architecture

- `frontend/`: React, Vite, TypeScript, Tailwind CSS, Motion, and Lucide.
- `backend/`: Node.js, Express, TypeScript, security middleware, health controller, and routes.
- `backend/prisma/`: PostgreSQL datasource, Prisma 7 schema, migration history and safe draft seed.
- `prisma.config.ts`: Prisma 7 CLI configuration and local placeholder URL for generation/validation only.
- `docs/`: architecture decisions, progress, and asset provenance.

## Public routes

`/`, `/tours`, `/tours/:slug`, `/destinations`, `/destinations/:slug`, `/experiences`, `/experiences/:slug`, `/tailor-made`, `/about`, `/blog`, `/blog/:slug`, `/contact`, `/privacy`, `/terms`, `/cancellation`, and a custom 404 route are implemented. Public content pages load draft records from the API.

See [docs/API.md](docs/API.md) for endpoint contracts and [docs/DATABASE.md](docs/DATABASE.md) for safe migration and seed procedures.

All tour, destination, experience and editorial content is illustrative and requires owner/factual review. No prices, bookings, verified contacts, live availability, reviews or supplier claims are published. Photography is represented by labeled placeholders until approved assets are supplied.

No secrets belong in source control. Use `.env` locally; `.env.example` contains placeholders only. Prelaunch mode is mandatory until the owner authorizes commercial activation after required regulatory and legal clearance.

If PowerShell blocks `npm.ps1`, use the Windows command shim in the same commands, for example `npm.cmd install` and `npm.cmd run build`.

## Phase 04G verification

See the [final report](docs/PHASE_04G_FINAL_REPORT.md), [administrative acceptance report](docs/PHASE_04_ADMIN_ACCEPTANCE.md), and [local recovery runbook](docs/BACKUP_AND_RECOVERY.md).

## Phase 05 CRM and suppliers

OWNER and ADMIN can open the business dashboard at `http://localhost:5173/admin/business`. Development supports read-only business review. The API permits business changes only in the authorized isolated synthetic database during PRELAUNCH. Use the current four migrations for isolated tests. See the [Phase 05 report](docs/PHASE_05_FINAL_REPORT.md) and [API overview](docs/API.md#phase-05-protected-business-api).
