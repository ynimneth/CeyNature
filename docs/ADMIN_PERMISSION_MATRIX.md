# Administrative API permissions

Paths are relative to `/api/v1`. Express also handles HEAD on GET handlers. CORS preflight uses the configured Origin, method and header allowlist. Administrative writes use Origin and session-bound CSRF. The login, activation and logout exceptions are listed below.

| Method and path | Access | Additional controls |
|---|---|---|
| POST /auth/login | Public | Trusted Origin, JSON, login intent, bounded body, IP and normalized account limits |
| POST /auth/logout | Public, idempotent | Trusted Origin, session-bound CSRF when a session exists |
| GET /auth/me, /auth/csrf | OWNER, ADMIN, EDITOR | Active session |
| POST /auth/activate | Public | Trusted Origin, JSON, IP limit, eligible single-use credential |
| POST /auth/password | OWNER, ADMIN, EDITOR | JSON, current password, IP limit, revocation on change |
| GET /admin/dashboard | OWNER, ADMIN, EDITOR | User totals and recent audit activity are OWNER only |
| GET /admin/tours, /admin/tours/destination-options | OWNER, ADMIN, EDITOR | Validated filters and bounded results |
| GET /admin/tours/:id, /admin/tours/:id/itinerary, /admin/tours/:id/preview | OWNER, ADMIN, EDITOR | Protected record response |
| POST /admin/tours, PATCH /admin/tours/:id, PUT /admin/tours/:id/itinerary | OWNER, ADMIN, EDITOR | Editable draft state and version checks on updates |
| POST /admin/tours/:id/archive or /restore | OWNER | Lifecycle, version and relationship checks |
| GET /admin/{destinations,experiences,journal} and /:id or /:id/preview | OWNER, ADMIN, EDITOR | Validated list filters or protected record response |
| POST /admin/{destinations,experiences,journal}, PATCH matching /:id | OWNER, ADMIN, EDITOR | Editable draft state and version checks on updates |
| POST /admin/{destinations,experiences,journal}/:id/archive or /restore | OWNER | Lifecycle, version and relationship checks |
| GET /admin/media, /admin/media/:id, /admin/media/:id/image | OWNER, ADMIN, EDITOR | Private, no-store; bounded list filters or image variant validation |
| GET /admin/media/reconcile | OWNER | Counts missing, untracked and unsafe entries |
| POST /admin/media | OWNER, ADMIN, EDITOR | Authorized before multipart parsing; bounded file size, image decode, concurrency and quota |
| PATCH /admin/media/:id, /admin/media/attachments/:kind/:id | OWNER, ADMIN, EDITOR | Version, metadata and draft eligibility checks |
| POST /admin/media/:id/archive or /restore | OWNER | Version checks and referenced-media protection |
| GET /admin/users, /admin/users/:id, /admin/users/:id/sessions | OWNER | Safe projections |
| POST /admin/users/reauthenticate | OWNER | JSON, current password, rate limit, five-minute proof bound to the session |
| POST /admin/users, PATCH /admin/users/:id | OWNER | JSON, recent proof; editable non-OWNER records |
| POST /admin/users/:id/{enable,disable,replace,reset,revoke,role} | OWNER | JSON, recent proof, protected OWNER records |
| POST /admin/users/:id/sessions/:sessionId/revoke | OWNER | JSON, recent proof, protected OWNER records |
| GET /admin/audit-logs, /admin/audit-logs/options, /admin/audit-logs/:id | OWNER | Bounded filters and safe response projection |
| GET /health, /health/ready; GET /{tours,destinations,experiences,blog} and matching /:slug | Public | Health and public demonstration catalog only |

There are no registered publication, permanent deletion, audit mutation or commercial routes. The matrix reflects source registrations and existing integration coverage spans representative routes.

Phase 05 adds owner-approved business routes. See the [business permission matrix](BUSINESS_PERMISSION_MATRIX.md) for OWNER, ADMIN and EDITOR access and the isolated PRELAUNCH write boundary.
