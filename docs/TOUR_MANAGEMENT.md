# Tour and itinerary management

Open [Tours](http://localhost:5173/admin/tours) from the admin sidebar. The workspace uses the existing session and admin layout. All three admin roles can view tours, create drafts, edit drafts and save draft itineraries. Only OWNER can archive a draft or restore an archived tour. Published tours are read-only in this phase.

## Working with drafts

1. Filter by title, slug, code, category or status. Use Next and Previous to navigate results.
2. Create a draft with a unique code and slug. The form suggests a slug from the title. Both identifiers are fixed after creation.
3. Enter descriptions, category, travel style, duration, highlights, inclusions and exclusions. Enter list items on separate lines in display order. Day tours use one day and zero nights.
4. In Edit draft, add and edit itinerary days, choose destination records and move days up or down. Confirm a removal before saving. The count warning compares itinerary days with the saved duration and allows incomplete drafts.
5. Open Preview to inspect saved content. Preview requires an authenticated admin session and includes no purchase or booking controls.
6. As OWNER, confirm Archive from the detail page. Restoration returns the tour to Draft and retains its itinerary and identifiers.

The existing models support day titles, descriptions, activities, illustrative accommodation and one destination per day. A visit to the same destination on multiple days remains valid. A destination already archived on a saved day may be kept or cleared. New links require a current available record. Existing image references are shown as text. Image editing, uploads, SEO fields for tours, structured meal or travel notes, category management and rich text are outside this phase.

## API

All paths below are relative to `/api/v1/admin/tours`. The existing session cookie authorizes reads. Writes also require a trusted Origin and the session-bound `X-CSRF-Token` from `GET /api/v1/auth/csrf`. Responses use private, no-store caching and the existing response envelope.

| Method | Path | Inputs and result |
| --- | --- | --- |
| GET | / | Validated page, limit, search, category, status and sort. Returns summaries and pagination metadata. |
| GET | /destination-options | Optional search. Returns at most 30 available destination IDs and names. |
| GET | /:id, /:id/preview, /:id/itinerary | Returns the tour and its saved ordered itinerary. |
| POST | / | Editable fields, code and slug. Returns 201 and the new draft. |
| PATCH | /:id | Editable fields and version. Returns the updated draft. |
| PUT | /:id/itinerary | Version, ordered days and explicit removedIds. Returns the saved tour and itinerary. |
| POST | /:id/archive, /:id/restore | Version. OWNER only. Returns the saved tour in its new status. |

Page size defaults to 20 and is capped at 100. Search and category inputs are capped at 100 characters. Sort accepts updated, title or duration. The editable lists allow up to 40 nonblank items of at most 300 characters per item. Duration supports 1–60 days, with nights one fewer than days. An itinerary may have up to 60 days. Write objects reject unknown fields, including publication status and client-selected day numbers. Stale edits, duplicate identifiers and conflicting lifecycle changes return 409. Invalid payloads return 400, missing sessions return 401, role and CSRF denials return 403 and an unknown tour returns 404.

Each mutation claims the tour row with its last observed updatedAt timestamp and permitted status. The timestamp advances at millisecond precision. Itinerary saves validate that every existing day is retained once or explicitly removed. The transaction checks destination IDs, temporarily moves conflicting day numbers out of range, and writes contiguous final day numbers and sort order while retaining day IDs. Content writes and audit insertion commit together. Dashboard activity remains OWNER-only and includes only event labels and timestamps.

PRELAUNCH prohibits publishing and keeps commercial routes unavailable. The existing local demo catalog remains visible. Drafts created by this module have an atomic TOUR_CREATED audit record that keeps them out of public lists and details. Preserve that marker when designing Phase 04F audit retention. Production visibility remains published-only.

## Local verification

Run `npm.cmd run dev:backend` and `npm.cmd run dev:frontend` in separate PowerShell windows. For automated tests, use the exact isolated PostgreSQL command in the [Phase 04B final report](PHASE_04B_FINAL_REPORT.md). The test database must have both migrations and empty authentication fixture tables. A manual mutation smoke test should use a synthetic draft in an isolated database. Use the existing development account for read-only review of the five established drafts.
