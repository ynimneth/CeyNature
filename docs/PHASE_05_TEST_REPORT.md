# Phase 05 verification

## Automated checks

The final suite passed 37 tests in eight files, including 21 PostgreSQL integration tests. There were zero failures and skips. The 31-test Phase 04 baseline remained intact. The business integration scenario checks anonymous, OWNER, ADMIN and EDITOR boundaries, CSRF, strict inputs, shared contact warnings, stale updates, operational transitions, scoped communications, task completion, supplier approval, decimal history, overlapping rate races, zero and incomplete evaluations, lifecycle and audit. Additional unit checks cover the live isolated write boundary, Sri Lanka business dates, evaluation scoring, rate date validity and strict inquiry validation.

Lint, typecheck, frontend and backend builds, Prisma validation and generation, migration status, schema diff, npm audit, and Git whitespace checks passed. The test command and frontend build used the Vite runner config loader because the default config bundler hit the managed workspace sandbox in earlier phases. npm audit reported zero vulnerabilities. The build emitted the existing Zod annotation warnings. The test and browser processes also emitted a non-failing pg client concurrency deprecation from Prisma's PostgreSQL adapter. No dependency version changed.

## Edge verification

The loopback harness verified the actual isolated database and disposable media path. All fixtures and sessions were synthetic. The workflow signed in as OWNER, created a customer and preferences, recorded an assigned inquiry with dates and decimal budget, added a manual communication, advanced the pipeline, and completed a follow-up. It created a supplier and accommodation service, confirmed a date-bounded rate, and recorded an availability observation, verification evidence, OWNER decision and evaluation. Planning eligibility, READY_FOR_QUOTATION, business dashboard counts and related audit events were checked. Quotation, booking and payment tables stayed empty. ADMIN could view business records. EDITOR could not see business navigation, open a direct route or use a business API.

Representative dashboard reflow passed at 320, 360, 390, 768, 1024 and 1440 px. Populated customer, inquiry and supplier views also passed at 320 and 1440 px. At 390 px, a real Tab moved between customer name fields and the browser reported a visible outline. The Create control had a white background, forest text and border, and a 44 px target. The sampled customer form had no unlabeled controls. Exhaustive keyboard and screen-reader review remains open.

The first browser harness run stopped during an inquiry transition wait. Its cleanup raced an outstanding request. Only identified synthetic remnants were removed. The guarded wait and later runs completed, with development untouched.

## Populated performance sample

Edge sent 20 sequential measured requests per endpoint after two warm-ups, with a two-second deadline. The isolated sample added 30 customers, 60 inquiries, 30 follow-ups and 30 suppliers to the browser workflow dataset. Times include response-body reading. P95 uses the 19th sorted sample. All 120 measured requests returned HTTP 200 with zero errors. The representative assignment query used an index in one run and did not use an index in the final small sample. List pages and option requests remained bounded. Production concurrency and browser loading performance were outside these checks.

| Endpoint | Min ms | Median ms | P95 ms | Max ms | Response bytes |
|---|---:|---:|---:|---:|---:|
| Filtered customers | 4.8 | 6.4 | 6.9 | 8.7 | 2,136 |
| Filtered inquiries | 4.8 | 5.7 | 6.6 | 6.9 | 5,076 |
| Follow-ups due today | 5.5 | 7.0 | 7.6 | 8.3 | 4,537 |
| Filtered suppliers | 5.6 | 7.1 | 9.1 | 15.0 | 3,609 |
| Supplier rate history | 4.3 | 5.4 | 7.5 | 15.0 | 781 |
| Business dashboard | 6.8 | 7.9 | 9.6 | 9.9 | 1,390 |

The production build split business routes from the public entry. The main JavaScript entry was 484.40 kB (142.90 kB gzip), and CSS was 25.51 kB (6.10 kB gzip). A separate read-only development API smoke passed readiness, four public catalogue list/detail pairs, five anonymous business boundaries, and four absent commercial routes.
