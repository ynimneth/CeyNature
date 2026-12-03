# Phase 04 implementation plan

Each sub-phase ends with owner review. Keep PRELAUNCH enabled and use synthetic fixtures for workflow tests.

Phase 04D is implemented and functionally verified locally. Development full-row preservation awaits owner review. See the [final verification report](PHASE_04D_FINAL_REPORT.md). Phase 04E requires explicit owner approval.

Phase 04E was authorized from commit efd68b4. Phase 04F requires explicit owner approval. The Phase 04D historical preservation limitation remains documented in its original report.

Phase 04F is complete and technically verified. See the [final report](PHASE_04F_FINAL_REPORT.md). Phase 04G requires explicit owner approval.

| Phase | Deliverable | Acceptance criteria |
| --- | --- | --- |
| 04A | Audit and database foundation | Classify current code, verify baseline API and tools, apply reviewed additive migration after backup, regenerate the client, and verify migration status and existing data preservation. |
| 04B | Secure authentication and authorization | Interactive owner bootstrap and login, logout and session lookup work. Automated tests cover generic login failures, throttling, CSRF, CORS, cookie attributes, expired and revoked sessions, disabled users and role-based denial. |
| 04C | Admin dashboard and protected navigation | The login page and admin layout handle loading, errors and expired sessions. Direct navigation and refresh require a valid server session. Dashboard counts come from protected APIs and support real empty states. |
| 04D | Tour and itinerary management | Authorized users can paginate, search, edit, archive and manage tour itineraries. Validate and transact itinerary changes. Test role boundaries, ordering, uniqueness and public visibility rules. |
| 04E | Destination, experience and journal management | Validated CRUD, pagination, archive and role-gated editorial publishing work. Test slug uniqueness, references and public visibility. |
| 04F | Media, user management and audit logs | Validate media size, type and storage access, and record provenance. Test owner-only account and role changes, last-owner protection, session revocation and redacted, paginated audit history. |
| 04G | Final integration and security testing | Exercise bootstrap through content management with synthetic data. Run lint, typecheck, tests, builds and dependency audit. Verify recovery on an isolated database, authorization boundaries, public regressions and server-side prelaunch gates. |

## Phase 04B design

The owner approved Phase 04B. See [Authentication](AUTHENTICATION.md) for the implemented endpoints, defaults, permission matrix, and verification. Owner account creation remains an interactive owner action.

- Expose POST /api/v1/auth/login, POST /api/v1/auth/logout and GET /api/v1/auth/me. Zod validates input at the HTTP boundary. Controllers manage responses and cookie headers, services enforce authentication rules, and repositories own Prisma access. Return generic credential errors, 401 for missing or invalid sessions, 403 for denied permissions or CSRF, and 429 for throttling. Send Cache-Control: no-store for authentication responses.
- Use Argon2id with a fresh salt per password and benchmark the work factors on the target runtime. Normalize and validate email once at each input boundary, then persist it in the existing unique email field. Use generic failures and a dummy password verification for unknown accounts. Rate-limit by both source IP and normalized account key before expensive verification, with a shared limiter for multi-instance deployments and a narrowly configured trusted proxy policy.
- Generate opaque 32-byte tokens with Node crypto.randomBytes and encode them as base64url. Store only the lowercase SHA-256 hex digest. Issue a fresh token upon login and create the session, update lastLoginAt and write a safe audit event in one transaction. Enforce proposed 12-hour absolute and 30-minute idle limits, with bounded activity updates. Check current account status and role on every protected request. Revoke sessions on logout, account disablement, password change and role changes. Use UTC for persisted timestamps.
- Set host-only HttpOnly cookies with SameSite=Lax, an explicit path and Secure in HTTPS environments. Allow insecure cookies only for local HTTP development. Use matching cookie attributes on clear. Prefer same-origin frontend and API in HTTPS environments. Where browser origins differ, configure credentialed CORS for an exact origin allowlist and keep localhost exceptions development-only.
- Validate Origin against the configured allowlist on state-changing requests, including login. Require JSON and a custom header on login. Use a session-bound HMAC token in a custom header on authenticated writes, including logout. Read current permissions from the server and deny by default. OWNER manages accounts, roles and sensitive business settings. OWNER and ADMIN can publish, and all three roles can edit drafts.
- Bootstrap the first OWNER through an interactive local CLI with hidden password entry and confirmation. Reject noninteractive input and pass no credentials through command arguments or logs. Serialize the first-owner check and insert in a transaction to prevent concurrent duplicate bootstrap. Audit creation using a typed metadata allowlist. Use the same redaction for login and session events. Audit metadata may carry event codes and internal IDs only.


## Phase 04G

Phase 04G evidence and open acceptance checks are recorded in the [final report](PHASE_04G_FINAL_REPORT.md) and [Phase 04 acceptance report](PHASE_04_ADMIN_ACCEPTANCE.md). Owner review is required before further phase work.
