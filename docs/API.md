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

List endpoints accept `page`, `limit`, `search` and content-specific filters. Responses use `{ success, data, meta }` for lists and `{ success, data }` for details. Errors use `{ success: false, error: { code, message } }`.

The frontend reads `VITE_API_BASE_URL`, defaulting to `http://localhost:4000/api/v1`.
