# Phase 04G local performance

Measurements used Node 26.13.1, PostgreSQL 17, Windows and the development reference dataset. The loopback HTTP process served routes serially. Each endpoint received two warm-up requests and ten timed requests including response JSON parsing. Values are milliseconds and percentile estimates use the nearest rank.

| Endpoint | Requests measured | p50 | p90 |
|---|---:|---:|---:|
| /health | 10 | 1.22 | 1.69 |
| /health/ready | 10 | 1.22 | 1.59 |
| /tours | 10 | 5.53 | 5.73 |
| /destinations | 10 | 3.12 | 3.57 |
| /experiences | 10 | 3.16 | 3.72 |
| /blog | 10 | 2.59 | 3.08 |

Tours had the highest observed public latency in this sample. The repository reads itinerary details and checks related destination visibility in a repeatable-read transaction. No query-plan bottleneck was established from this catalog sample.

The authenticated loopback run used Supertest, a synthetic OWNER, 20 timed serial reads per route and two warm-ups. The isolated database had empty content tables. Times include the client request and response.

| Administrative route | p50 (ms) | p95 (ms) |
|---|---:|---:|
| Dashboard | 6.69 | 8.08 |
| Tours | 4.33 | 5.22 |
| Destinations | 4.11 | 5.53 |
| Experiences | 4.06 | 4.90 |
| Journal | 4.20 | 5.38 |
| Media | 5.52 | 5.71 |
| Users | 3.91 | 6.21 |
| Audit logs | 3.74 | 4.68 |

Dashboard had the highest authenticated median. The browser-based timing attempt stopped on a navigation timeout. Browser loading, admin polling, larger-dataset query plans, concurrent traffic and media upload latency remain unmeasured.

The initial production build produced one 479.28 kB JavaScript entry (141.26 kB gzip) and 25.39 kB CSS (6.07 kB gzip), with Vite processing completing in 2.36 seconds. The public and administration entry points share eager imports. This limits what can be inferred about browser loading from bundle size alone. No runtime performance change or before/after latency claim was made.

## Focused completion benchmark

One sequential loopback client measured each route after two warm-ups. The 20 measurements per row used a 1.5-second response timeout and a two-second request deadline. Median and P95 use nearest rank, at sorted positions 10 and 19. Every row returned HTTP 200 for all 20 requests with zero errors. Sizes are uncompressed response bytes from Content-Length.

The verified isolated fixture held 48 tours, 192 linked itinerary days, 32 destinations, 28 experiences, 28 journal posts, 25 synthetic users, 160 seeded audit events and one processed media asset. Page 2 for list routes requested ten items.

| Route under `/api/v1` | Min ms | Median ms | P95 ms | Max ms | Bytes |
|---|---:|---:|---:|---:|---:|
| /health | 0.81 | 1.07 | 1.75 | 1.97 | 103 |
| /health/ready | 1.00 | 1.17 | 1.88 | 1.88 | 55 |
| /tours, page 2 | 4.55 | 5.47 | 7.66 | 8.49 | 21,021 |
| /destinations, page 2 | 2.78 | 3.64 | 4.88 | 5.79 | 11,428 |
| /experiences, page 2 | 2.85 | 3.31 | 4.01 | 4.61 | 11,028 |
| /blog, page 2 | 2.67 | 3.26 | 3.81 | 4.00 | 11,292 |
| /tours/:slug | 2.88 | 3.37 | 4.16 | 4.33 | 2,108 |
| /admin/dashboard | 4.50 | 5.40 | 6.08 | 6.88 | 1,258 |
| /admin/tours, page 2 | 2.91 | 3.28 | 4.38 | 4.98 | 2,777 |
| /admin/destinations, page 2 | 2.65 | 3.43 | 4.17 | 6.09 | 2,276 |
| /admin/experiences, page 2 | 2.46 | 3.02 | 4.36 | 4.63 | 2,064 |
| /admin/journal, page 2 | 2.50 | 3.14 | 4.21 | 5.41 | 2,002 |
| /admin/media | 3.32 | 4.23 | 5.27 | 6.40 | 470 |
| /admin/media/:id/image?variant=thumb | 3.01 | 3.53 | 4.25 | 5.53 | 230 |
| /admin/users, page 2 | 2.63 | 3.47 | 4.06 | 4.89 | 2,554 |
| /admin/audit-logs, page 2 | 2.49 | 3.18 | 3.83 | 3.90 | 2,372 |

Read-only EXPLAIN on representative queries showed an itinerary index scan, a sequential scan for the small tour table, and a sort over a sequential scan for the small audit table. The list implementations bound page size. The public tour list loads itinerary data and filters linked destination visibility in batches. Its payload was the largest measured, which makes itinerary projection a candidate for measurement on larger catalogs. Dashboard aggregates are a fixed set of queries, and the admin layout also requests dashboard data for its status banner. No measured result justified a schema or query change.

The final build retained the same asset sizes. Edge recorded one session lookup, one dashboard request and two tour-list requests for direct Tours navigation plus one deliberate Refresh, with zero recorded console warnings or exceptions in that sample. The integrated private preview rendered the WebP image after authenticated delivery. Browser loading times, production concurrency and large-scale results remain outside these measurements.
