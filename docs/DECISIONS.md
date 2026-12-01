# Architecture decisions

## ADR-001: React + Vite + TypeScript

Phase 01 uses React 19, Vite 7, and TypeScript 5.9 for a small, fast client foundation with stable local development and a straightforward path to future pages. The frontend now lives under `frontend/` and uses strict TypeScript with Vite's bundler module resolution.

## ADR-002: Prelaunch-only scope

The first phase contains only a static brand landing page and an email link. Booking flows, payment processing, customer accounts, analytics with personal data, and production deployment are explicitly out of scope until requirements are confirmed.

## ADR-003: Minimal dependency surface

Only the React runtime and development tooling are included. A design system, backend, database, and third-party commercial services will be evaluated after Phase 01 approval.

## ADR-004: Split frontend and backend workspaces

The agreed architecture is represented directly by `frontend/` and `backend/`. The root package scripts orchestrate checks without requiring a running database. The backend exposes only a non-commercial health endpoint in this phase.

## ADR-005: Tailwind tokens and security baseline

Tailwind CSS v3 defines the approved forest, ivory, nature, and gold tokens through the root PostCSS/Tailwind configuration. Express uses Helmet, explicit CORS, a JSON body limit, and disabled `x-powered-by`. No commercial endpoint or customer data flow exists yet.

## ADR-006: Prisma without a database connection

The PostgreSQL datasource and Prisma generator are present in `backend/prisma/schema.prisma`, but Phase 01 does not connect, migrate, seed, or reset a database. This keeps frontend and health-check development independent of local PostgreSQL.

## ADR-007: Prisma 7 PostgreSQL adapter boundary

Prisma and `@prisma/client` are pinned together at 7.10.1. Prisma 7 uses the new `prisma-client` generator with an explicit output directory and a root `prisma.config.ts`. PostgreSQL access is prepared with `@prisma/adapter-pg`, but `backend/src/services/prisma.ts` creates the client lazily and throws a clear configuration error if `DATABASE_URL` is absent. This keeps Phase 01 health and frontend development independent of a running database.

## ADR-008: Controlled dependency security upgrade

Zod is pinned to 4.6.7; the existing environment schema remains compatible and no application validation schema required a breaking migration. `eslint-plugin-react-hooks` 7.1.1 and its transitive `zod-validation-error` 4.0.2 support Zod 4. Prisma 7.10.1 publishes `effect` 3.20.0 through `@prisma/config`, while npm audit identifies Effect versions through 3.22.0 as high severity. A narrowly scoped npm override pins `effect` to 3.22.5, the first non-vulnerable compatible 3.x patch release verified by `npm audit`, Prisma generation, typechecking, tests, and builds. No `npm audit fix --force` was used.

## ADR-009: Phase 02 public UI uses typed local draft data

The public website uses typed data in `frontend/src/data/content.ts` and React Router routes. This keeps the Phase 02 frontend useful without a PostgreSQL connection and gives later API work a clean replacement boundary. Tour, destination, experience and journal content is explicitly illustrative; no prices, availability, supplier claims, reviews or verified contact details are presented.

## ADR-010: Missing photography remains visible as an asset blocker

No owner-provided or licensed photography was available. Instead of hotlinking or inventing imagery, the UI uses restrained colour placeholders with accessible labels. `docs/ASSETS.md` records the replacement requirement. The visual system still establishes the approved forest, ivory, nature green and gold direction while keeping launch asset approval explicit.

## ADR-011: Tailor-made planner is local-only

The multi-step journey planner validates synthetic demonstration values with Zod 4, keeps state in memory, and never calls the backend, localStorage, email or payment services. It is intentionally a demo until commercial, privacy and regulatory approvals exist.

## ADR-012: Phase 03A database verification is read-only

Phase 03A verified the owner-configured `DATABASE_URL` with `SELECT 1`, without logging or exposing credentials. The database responded successfully, had no public tables, and had no `_prisma_migrations` table. That empty-state evidence was used as the safety gate for the reviewed initial Phase 03 migration; no reset or destructive operation was performed.

## ADR-013: Phase 03 public content is database-backed

Public content routes are registered under `/api/v1` and query Prisma repositories rather than returning hardcoded API data. Prelaunch mode permits draft and published content for local review; disabling prelaunch restricts public queries to published records. Readiness performs a bounded `SELECT 1` check and returns HTTP 503 when PostgreSQL is unavailable.

## ADR-014: Initial Phase 03 migration and seed

The initial migration was applied only after confirming the owner database was reachable and empty. The seed uses stable slugs and `upsert` operations with empty updates, so rerunning it is safe and does not overwrite owner edits. Commercial and personal operational records remain unseeded.
