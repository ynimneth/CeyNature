# Phase 04B final verification

The owner confirmed successful OWNER bootstrap and sign-in to the protected admin portal. Final verification used the existing isolated local PostgreSQL database `ceynature_auth_test_phase04b`.

## Why Vitest skipped the integration tests

`vitest.config.ts` includes `backend/src/**/*.test.ts` and runs in the Node environment. In `backend/src/auth.integration.test.ts`, the enclosing `describe.skipIf(!testUrl)` marks all nine tests skipped when `AUTH_TEST_DATABASE_URL` is unset or empty. The application's `DATABASE_URL` does not opt the suite in. Running without the test variable reproduced 9 passed, 9 skipped and 0 failed.

## Database configuration and safeguards

Use an exclusive local PostgreSQL test database with both existing Prisma migrations applied to `public` and empty User, Session and AuditLog tables. `AUTH_TEST_DATABASE_URL` must point to that database. The final run also scoped `DATABASE_URL` to the isolated database in the test and Prisma subprocesses.

The suite accepts `ceynature_tours_test` or an existing database named `ceynature_auth_test_*`. It validates the PostgreSQL scheme, loopback host and allowed database name, rejects URL query parameters and fragments, then checks the actual database and schema on the connection before checking for empty tables or changing any rows. Negative checks rejected a direct development target and an isolated-looking URL with a development database query override before connecting. Fixture cleanup returned all three test tables to zero rows.

Reuse `ceynature_auth_test_phase04b` on this workstation. `ceynature_tours_test` is the recommended name for a fresh dedicated database. Creating a new database would require owner approval. The existing migrated test database was sufficient for this verification.

## Re-run on Windows PowerShell

From the repository root, run the following against the existing isolated database. It derives the local connection privately, checks migration status, and passes the test URL only to the subprocesses. If running on another machine with an approved, migrated `ceynature_tours_test`, change the test database name on the `url.pathname` line.

```powershell
@'
import 'dotenv/config'
import { spawnSync } from 'node:child_process'

const url = URL.parse(process.env.DATABASE_URL ?? '')
if (!url || !['postgres:', 'postgresql:'].includes(url.protocol)
  || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  || url.pathname !== '/ceynature_tours') {
  throw new Error('Expected the local ceynature_tours development configuration')
}

url.pathname = '/ceynature_auth_test_phase04b'
url.search = ''
url.hash = ''
const env = { ...process.env, DATABASE_URL: url.href, AUTH_TEST_DATABASE_URL: url.href }
for (const command of [
  'npx.cmd prisma migrate status --config prisma.config.ts',
  'npm.cmd test',
]) {
  const result = spawnSync('cmd.exe', ['/d', '/c', command], { env, stdio: 'inherit' })
  if (result.status !== 0) process.exit(result.status ?? 1)
}
'@ | node --input-type=module
```

## Results

| Check | Result |
| --- | --- |
| Isolated PostgreSQL auth integration | 9 passed, 0 failed, 0 skipped |
| Full suite with integration enabled | 18 passed across 6 files, 0 failed, 0 skipped |
| Lint, typecheck, build and Git diff whitespace check | Passed. Vite emitted the existing non-failing Zod annotation warnings. |
| npm audit | 0 vulnerabilities |
| Isolated migration status | Both existing migrations applied |

The nine integration cases verified concurrent owner bootstrap and retry rejection, uniform invalid-credential responses, digest-backed session creation and rotation, safe profile fields, authenticated access, absolute and idle expiry, revocation and disabled-user rejection, credentialed CORS and login intent, session-bound CSRF and idempotent logout, OWNER-only permission enforcement, Secure cookie headers, and account throttling. The authorization test uses a protected test handler. Deployment-level HTTPS and reverse-proxy behavior are outside this test coverage.

The live development API returned 200 for health, readiness, all four public lists and one detail per collection. Readiness reported a connected database and PRELAUNCH stayed enabled. Invalid pagination returned 400. Representative inquiry, quote acceptance, booking and payment POST requests returned 404, consistent with the absence of commercial write routes.

Read-only before-and-after comparisons matched for the owner account, sessions, audit events, settings and public content. The development database retained one active OWNER, two sessions, seven audit events, five tours, 14 destinations, seven experiences, 46 itinerary days, three journal posts and one settings record.

Phase 04B has no remaining local verification blockers. The limiter remains process-local, and public deployment requires reverse-proxy and rate-limit verification. Phase 04C is ready for owner review and requires explicit approval to begin.
