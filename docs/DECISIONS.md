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

## ADR-015: Explicit local development CORS origins

The backend allows the configured `FRONTEND_ORIGIN` plus the two standard local Vite origins, `http://localhost:5173` and `http://127.0.0.1:5173`. Unknown origins remain rejected. This keeps local browser testing reliable without enabling wildcard CORS.

## ADR-016: Draft tour filters remain server-backed

Tour search, interest/category, duration and destination filters are sent to the public API and evaluated by the Prisma repository. The frontend keeps only the option labels needed to render controls. Draft content remains illustrative and no commercial availability or pricing is inferred from filtering.
## ADR-017: Owner-provided logo integration

The verified owner-provided monochrome logo is used in the light header and the white-on-forest logo is used in the footer. The assets remain local to the frontend and are loaded through the Vite asset pipeline; no external image service is required. Descriptive alternative text identifies the brand and journey descriptor for assistive technology.
## ADR-018: Shared keyboard accessibility baseline

The skip link now targets a focusable main landmark, and shared interactive elements receive a consistent visible `:focus-visible` outline. This improves keyboard navigation without changing the visual layout or introducing a third-party accessibility dependency. Reduced-motion behavior remains preserved in the global stylesheet.

## ADR-019: Extend the existing administration tables

Phase 04A retains the existing User, Session and AuditLog model names, role/status enums and foreign keys. Session deletion cascades from its user, while the audit actor foreign key becomes null so history survives. The additive SQL migration enforces lowercase whitespace-free email, lowercase SHA-256 digest format and JSON-object audit metadata. These CHECK constraints live in SQL and must be preserved in future migrations. Phase 04B will validate email syntax, hash passwords and tokens before persistence, and allowlist audit fields at the service boundary.

## ADR-020: Database-backed admin sessions

Phase 04B uses Argon2id through the pinned Windows-compatible library, a transaction advisory lock for first-owner creation, and the existing Prisma models. Authentication uses a host-only HttpOnly cookie with an opaque 256-bit token. PostgreSQL stores only its SHA-256 digest. A domain-separated HMAC derives a CSRF token from the current session token. The local rate limiter uses a bounded memory budget, and deployment requires a shared limiter for multiple API instances. The permission matrix reserves account and sensitive settings management for OWNER and publishing for OWNER or ADMIN.

## ADR-021: Verify the isolated authentication test target

Final verification reused the migrated ceynature_auth_test_phase04b database. The test suite allows ceynature_tours_test for fresh setups. It validates the connection URL before connecting and checks the actual database name and public schema before enabling fixture writes or cleanup.

## ADR-022: Read-only dashboard with owner-only activity

The dashboard groups existing publication statuses in a repeatable-read snapshot. Successful reads confirm database connectivity and return the runtime PRELAUNCH flag. The existing permission matrix grants no audit access to ADMIN or EDITOR, so the dashboard permits only OWNER to read recent activity. The query selects only event labels and timestamps, with a maximum of ten events. Dashboard requests use the existing session middleware and activity policy.

## ADR-023: Tour draft lifecycle and itinerary transactions

Phase 04D reuses Tour, ItineraryDay, Destination and AuditLog without a migration. All existing draft editors can edit draft tours. Archive and restore are reserved for OWNER. Published tours are read-only. Optimistic locking uses the parent tour timestamp for both tour and itinerary writes. Two-stage day renumbering preserves identifiers and the unique tour/day constraint. The immutable creation audit event distinguishes private admin-created drafts from the legacy PRELAUNCH demo catalog. Its retention is required while the associated tour is a draft.

## ADR-024: Shared private draft lifecycle for editorial content

Destination, Experience and BlogPost reuse transactional creation markers and optimistic locking. Retain those creation markers while the matching records remain drafts. The public catalog includes existing demo drafts in PRELAUNCH and suppresses newer private drafts, including private destination names and slugs in tour details and tour destination filters. OWNER may archive only unreferenced destination drafts. The destination update and itinerary validation use conflicting PostgreSQL row locks to preserve existing links during concurrent changes. Existing media references remain read-only.

## Proposed ADR-025: Managed covers and one-time admin activation

Use optional managed cover relations alongside existing image fields. Keep new media private during PRELAUNCH and store sanitized derivatives outside the web root. Add expiring, digest-only activation credentials for non-OWNER accounts. The migration and dependencies await explicit owner approval. See the [Phase 04F proposal](PHASE_04F_FINAL_REPORT.md).

The owner approved the exact SQL and dependency pins. The activation row persists as the pending marker until successful redemption. Deactivation retires its credential while preserving the marker. The database-backed user-row lock coordinates redemption, enable/disable, replacement and revocation with session admission.


## Phase 04G

Phase 04G kept the existing role and activation policies, session design, Prisma schema and dependency set. Account writes now enforce the media type already used by their frontend callers. The dashboard shares the existing secondary action style with a stronger enabled border. Database recovery used a rollback transaction in the dedicated recovery database.

The focused continuation retained the existing fixes and kept the browser and performance harnesses in the ignored verification location. Populated fixtures used the authorized isolated database and disposable media directories. Development preservation was checked by comparing the original archive data stream with a read-only live snapshot. No dependency, schema or application changes were needed.

## Phase 05A proposal

The initial Phase 05A proposal extended the existing Customer, Inquiry and Supplier models while preserving operational and financial links. It proposed shared OWNER and ADMIN access with separate OWNER lifecycle and approval actions and excluded EDITOR from business data. The schema, business rules and permission policy required owner approval at that checkpoint. The owner subsequently approved the revised migration and business policy. No dependencies were added. [Architecture](PHASE_05_ARCHITECTURE.md) · [Permission matrix](BUSINESS_PERMISSION_MATRIX.md)

The owner conditionally approved the business policies, with a 0–5 evaluation scale and no unapproved availability freshness threshold. The initial rehearsal used SQL that could not support zero. The revised candidate uses 0–5 and explicit transaction boundaries.

The owner approved the revised bytes and exclusively authorized the named isolated recovery target. The backup and rollback restore passed while SHARE locks prevented writes to the original development tables. Deployment requires the existing backend and direct database writers to be paused through the final matching precheck and post-migration verification.

Phase 05 deployed the approved migration under the confirmed writer-free window. Business writes require the verified live local isolated database identity and PRELAUNCH. Business modules share the existing session, Origin, CSRF, validation and audit stack. Rate confirmation locks the supplier record and uses a serializable transaction. The frontend loads the business workspace separately from the public entry.
