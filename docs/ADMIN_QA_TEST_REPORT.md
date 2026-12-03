# Phase 04G validation and regression tests

The Phase 04F baseline was 31 tests in seven files, including 20 isolated PostgreSQL tests. Phase 04G retained those counts and added checks within two integration scenarios.

| Command | Result |
|---|---|
| `npm.cmd run lint` | Passed |
| `npm.cmd run typecheck` | Frontend and backend passed |
| `npm.cmd test` | 31 passed, zero failures or skips, seven files, including 20 PostgreSQL integration tests |
| `npm.cmd run build` | Frontend and backend passed; existing Rollup warnings about Zod annotation placement |
| `npm.cmd run db:validate` and `npm.cmd run db:generate` | Passed with Prisma 7.10.1 |
| `npx.cmd prisma migrate status --config prisma.config.ts` | Development and isolated test targets current with three migrations |
| `npx.cmd prisma migrate diff --from-config-datasource --to-schema backend/prisma/schema.prisma --exit-code --config prisma.config.ts` | No difference in development |
| `npm.cmd audit` | Registry response reported zero vulnerabilities |
| `git diff --check` | Passed |

The default sandbox initially denied esbuild access to the project parent path. Vite's runner config loader passed inside the sandbox, and the unchanged commands passed with approved access. The npm advisory command needed registry access. Neither workaround changed application configuration or dependencies.

Synthetic integration coverage includes session expiry and revocation, role and OWNER boundaries, session-bound CSRF and reauthentication, activation and account races, dashboard projections, content transactions, draft visibility, media validation and private delivery, and read-only audit projection. New assertions verify unsupported JSON media types and recovery of both media derivatives with matching hashes, image decoding and storage reconciliation.

A bounded read-only local HTTP check confirmed health, readiness, four public list routes and their response times. Edge rendered 11 public routes at 1440 px and tested the home and login screens at all six required widths. Anonymous direct navigation to tours redirected to admin login. Synthetic OWNER, ADMIN and EDITOR accounts signed in through the form. The smoke run completed 78 screen checks across those roles and verified OWNER-only Users and Audit Logs access. Escape dismissal and focus return passed for all three roles. Public browser calls to the external development API address were blocked in that harness. The separate HTTP check verified database-backed public API responses. At this initial checkpoint, the cross-module UI mutation workflow was pending. The focused final regression below records its completion.

A separate read-only development API smoke verified four catalog lists and their first detail pages, eight anonymous admin reads returning 401, and four unavailable commercial routes returning 404. Development readiness confirmed PRELAUNCH. No synthetic fixtures remained in the checked isolated user, session, audit, media and tour tables after browser and recovery verification.

## Focused final regression

The continuation reran lint, typecheck, the unchanged test command against isolated PostgreSQL and temporary media storage, the production build, Prisma validation, generation and migration status, npm audit and Git whitespace review. All passed. Vitest again reported 31 passing tests in seven files, including 20 PostgreSQL integration tests, with zero failures and skips. The build repeated only the existing Zod annotation warnings. npm audit returned zero vulnerabilities. The development API smoke reconfirmed PRELAUNCH, four catalog list/detail pairs and four unavailable commercial routes.

The focused Edge workflow completed through dashboard and audit review and included the activation and multipart upload forms, populated itinerary editing, private preview, archive guards, role and session changes, and password change. The continuation made no application code changes. [Integrated workflow](ADMIN_INTEGRATION_AUDIT.md) · [Accessibility evidence](ACCESSIBILITY_AUDIT.md)
