# Ceynature Tours

Prelaunch foundation for Ceynature Tours — Sri Lanka Private Journeys. The current Phase 03 foundation provides a React/Vite frontend, an Express/TypeScript API, database-backed public draft content, Tailwind brand tokens, and Prisma 7 PostgreSQL integration. Commercial inquiries, bookings, payments, and real email are disabled.

## Requirements

- Node.js 22.11+ (Node.js 26.13.1 verified; Prisma 7.10.1 supports Node 20.19+, 22.12+, or 24+)
- npm 10+ (npm 11.20.0 verified)
- PostgreSQL is required for the database-backed API and optional for frontend-only work.

## Windows PowerShell setup

```powershell
npm.cmd install
Copy-Item .env.example .env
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
npx.cmd prisma migrate dev --name <reviewed-name> --config prisma.config.ts
npm.cmd run db:seed
```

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
