# Ceynature Tours

Prelaunch foundation for Ceynature Tours — Sri Lanka Private Journeys. Phase 01 provides a React/Vite frontend, an Express/TypeScript API health endpoint, Tailwind brand tokens, and Prisma PostgreSQL scaffolding. Commercial inquiries, bookings, payments, and real email are disabled.

## Requirements

- Node.js 22.11+ (Node.js 26.13.1 verified)
- npm 10+ (npm 11.20.0 verified)
- PostgreSQL is optional for Phase 01; the health endpoint does not connect to it.

## Windows PowerShell setup

```powershell
npm install
Copy-Item .env.example .env
```

Run the frontend in one terminal:

```powershell
npm run dev:frontend
```

Run the backend in a second terminal:

```powershell
npm run dev:backend
```

The frontend runs at `http://localhost:5173`. The API health check is `http://localhost:4000/api/v1/health`.

## Validation

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Generate the Prisma client without connecting to PostgreSQL:

```powershell
npm run db:generate
```

The current Prisma schema only establishes the PostgreSQL datasource and generator; no migration or database connection is performed in Phase 01.

## Architecture

- `frontend/`: React, Vite, TypeScript, Tailwind CSS, Motion, and Lucide.
- `backend/`: Node.js, Express, TypeScript, security middleware, health controller, and routes.
- `backend/prisma/`: PostgreSQL datasource and Prisma client foundation for a later approved phase.
- `docs/`: architecture decisions, progress, and asset provenance.

No secrets belong in source control. Use `.env` locally; `.env.example` contains placeholders only. Prelaunch mode is mandatory until the owner authorizes commercial activation after required regulatory and legal clearance.
