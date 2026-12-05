# Ceynature Tours API

The local API runs on `http://localhost:4000` and is prelaunch-only. Public content is read from PostgreSQL through Prisma; commercial inquiries, bookings and payments are not exposed.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/health` | Process health and prelaunch status |
| GET | `/api/v1/health/ready` | Database readiness; `200` when `SELECT 1` succeeds, otherwise `503` |
| GET | `/api/v1/tours` | Paginated draft tours |
| GET | `/api/v1/tours/:slug` | One draft tour with itinerary |
| GET | `/api/v1/destinations` | Paginated draft destinations |
| GET | `/api/v1/destinations/:slug` | One draft destination |
| GET | `/api/v1/experiences` | Paginated draft experiences |
| GET | `/api/v1/experiences/:slug` | One draft experience |
| GET | `/api/v1/blog` | Paginated draft journal posts |
| GET | `/api/v1/blog/:slug` | One draft journal post |
| GET | `/api/v1/admin/dashboard` | Protected content totals, dashboard status and owner activity summary |
| GET, POST | `/api/v1/admin/tours` | Protected paginated list and draft creation |
| GET, PATCH | `/api/v1/admin/tours/:id` | Protected tour detail and draft editing |
| GET, PUT | `/api/v1/admin/tours/:id/itinerary` | Read or save a draft itinerary |
| GET | `/api/v1/admin/tours/:id/preview` | Protected saved-content preview |
| POST | `/api/v1/admin/tours/:id/archive`, `/restore` | Owner-only draft lifecycle transitions |
| GET | `/api/v1/admin/tours/destination-options` | Bounded search of available destinations |

List endpoints accept `page`, `limit`, `search` and content-specific filters. Responses use `{ success, data, meta }` for lists and `{ success, data }` for details. Errors use `{ success: false, error: { code, message } }`.

The frontend reads `VITE_API_BASE_URL`, defaulting to `http://localhost:4000/api/v1`.

## Admin dashboard

Send the existing session cookie. OWNER, ADMIN and EDITOR can read the dashboard. Missing, invalid, expired and revoked sessions, or sessions for disabled accounts, return 401. The authorization guard returns 403 for an authenticated role without dashboard permission. The response sends `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`.

`data.content` includes tours, destinations, experiences and journal posts. Each group contains total, draft, published and archived counts. `data.system` reports a successful database read and the active server PRELAUNCH setting. `generatedAt` is an ISO timestamp. Only OWNER receives `recentActivity`, with up to ten allowlisted event labels and timestamps. Other roles receive `permissions.canViewAuditActivity: false` and the activity field is omitted.

See [Tour management](TOUR_MANAGEMENT.md#api) for draft input fields, permissions, CSRF, optimistic concurrency and errors.

## Phase 04E content management

Use `/api/v1/admin/destinations`, `/api/v1/admin/experiences` or `/api/v1/admin/journal`. Responses use the standard success, pagination and error envelopes. All requests require the admin session cookie. Protected responses use private, no-store and noindex. PATCH and POST also require a trusted Origin and the session-bound X-CSRF-Token.

| Method | Path relative to the resource | Contract |
| --- | --- | --- |
| GET | / | Optional page, limit, search, status, category and sort. Category filters region for destinations. Sort is updated or title. Page size defaults to 20 and is capped at 100. |
| GET | /:id or /:id/preview | Saved detail by UUID. |
| POST | / | Strict resource fields and slug. Returns 201 and a draft. |
| PATCH | /:id | Editable draft fields and version using the last observed updatedAt timestamp. |
| POST | /:id/archive or /:id/restore | OWNER only. Requires version. Destination archive conflicts when linked to an itinerary. |

Slugs are unique within a resource and fixed after creation. Search and category are bounded at 100 characters. Invalid or unexpected fields return 400, missing sessions 401, permission and CSRF denials 403, missing records 404, and duplicate slugs, invalid transitions or stale writes 409. No endpoints publish or permanently delete content.

See [Destination management](DESTINATION_MANAGEMENT.md), [Experience management](EXPERIENCE_MANAGEMENT.md) and [Travel Journal management](JOURNAL_MANAGEMENT.md) for field details.

Phase 04F adds protected media listing, upload, image delivery and draft cover links under `/api/v1/admin/media`. OWNER account and session management is under `/api/v1/admin/users`, with recent reauthentication on writes. OWNER audit reads are under `/api/v1/admin/audit-logs`. Credential setup uses `POST /api/v1/auth/activate`. Self-service password change uses `POST /api/v1/auth/password`. See the [media](MEDIA_MANAGEMENT.md), [account](USER_MANAGEMENT.md) and [audit](AUDIT_LOG_MANAGEMENT.md) guides.


## Phase 04G

Phase 04G requires `application/json` for activation, password change, administrative reauthentication and user write requests. Unsupported media types return 415 after applicable access guards. See the [complete permissions matrix](ADMIN_PERMISSION_MATRIX.md).

## Phase 05 protected business API

The following routes are served below `/api/v1/admin`. Collections return the existing paginated envelope. `page` and `limit` are bounded, with a maximum limit of 50. Writes require JSON, an authorized role, a trusted Origin and a session-bound CSRF token. A mismatched record version returns 409. The PRELAUNCH write gate compares the live database identity with the authorized isolated synthetic target.

| Paths | Operations |
|---|---|
| `/customers`, `/customers/:id` | List, create, view, edit. Record-specific POST `archive` and `restore` are OWNER-only. |
| `/customers/:id/communications` | Paginated history with optional inquiry filter, and append a manual record or correction. |
| `/inquiries`, `/inquiries/:id` | List, create, view, edit. Record-specific `assign`, `status` and `history` operations. |
| `/follow-ups`, `/follow-ups/:id` | List, create, view, edit and change status using `status`, `complete`, or `cancel`. |
| `/suppliers`, `/suppliers/:id` | List, create, view, edit. OWNER lifecycle operations use `archive`, `restore`, `suspend` and `deactivate`. |
| `/suppliers/:id/{contacts,services,rates}` | List, create, edit contacts/services and edit or revise rates. Rate actions use `/:childId/activate` or `/:childId/archive`. |
| `/suppliers/:id/{availability,verifications,evaluations}` | List and append dated observations, evidence or evaluations. OWNER decisions use `/verifications/decision`. |
| `/business/{options,dashboard}` | Bounded option search and protected aggregate reads. |

Amounts are decimal strings, business dates use YYYY-MM-DD, and timestamps include offsets. Detail responses use explicit projections. There are no public business routes, permanent delete endpoints, outbound messaging actions, or commercial operations. [Business permissions](BUSINESS_PERMISSION_MATRIX.md)
