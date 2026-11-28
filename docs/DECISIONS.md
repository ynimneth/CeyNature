# Architecture decisions

## ADR-001: React + Vite + TypeScript

Phase 01 uses React 19, Vite 7, and TypeScript 5.9 for a small, fast client foundation with stable local development and a straightforward path to future pages. The frontend now lives under `frontend/` and uses strict TypeScript with Vite's bundler module resolution.

## ADR-004: Split frontend and backend workspaces

The agreed architecture is represented directly by `frontend/` and `backend/`. The root package scripts orchestrate checks without requiring a running database. The backend exposes only a non-commercial health endpoint in this phase.

## ADR-005: Tailwind tokens and security baseline

Tailwind CSS v3 defines the approved forest, ivory, nature, and gold tokens through the root PostCSS/Tailwind configuration. Express uses Helmet, explicit CORS, a JSON body limit, and disabled `x-powered-by`. No commercial endpoint or customer data flow exists yet.

## ADR-006: Prisma without a database connection

The PostgreSQL datasource and Prisma generator are present in `backend/prisma/schema.prisma`, but Phase 01 does not connect, migrate, seed, or reset a database. This keeps frontend and health-check development independent of local PostgreSQL.

## ADR-002: Prelaunch-only scope

The first phase contains only a static brand landing page and an email link. Booking flows, payment processing, customer accounts, analytics with personal data, and production deployment are explicitly out of scope until requirements are confirmed.

## ADR-003: Minimal dependency surface

Only the React runtime and development tooling are included. A design system, backend, database, and third-party commercial services will be evaluated after Phase 01 approval.
