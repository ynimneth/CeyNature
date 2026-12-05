# Phase 05A database audit

Phase 05 started on clean `dev` at `a4458be`, matching the local `origin/dev` reference. At that starting checkpoint, Prisma reported three applied migrations and no schema drift, and the ledger checksums matched those three migration files.

| Existing model | Assessment | Proposed treatment |
|---|---|---|
| Customer | Requires additive extension | Keep identifiers, nonunique email, personal fields and legacy preferences. Add lifecycle and structured preference fields. Allow phone-only customers. |
| Inquiry | Requires additive extension | Keep reference, optional legacy customer link, tour link and commercial status values. Add operational states, assignment, travel dates, party detail, budgets, related preferences and history. |
| Supplier | Requires additive extension | Keep category, legacy profile fields, verification status and downstream links. Add separate lifecycle and normalized supplier records. |
| User | Fully suitable for identity | Add relational references for assignment and authenticated actors. Preserve roles and session rules. |
| Tour, Destination, Experience | Partially suitable for preference and service-area links | Reuse IDs. Add new links to destinations and experiences without changing publishing rules. |
| AuditLog | Fully suitable for event envelopes | Reuse the audit service with new allowlisted event labels and minimal metadata. |
| BusinessSettings | Fully suitable for existing settings | Leave its schema untouched. Document business deadline policy separately. |
| Quotation, QuotationItem, Booking, BookingSupplier, Payment, Expense and NotificationJob | Outside Phase 05 scope | Preserve existing schema, records and links. |
| Inquiry history, communication, follow-up, supplier contacts, services, rates, availability, verification and evaluation | Missing | Add eleven tables including two inquiry preference joins. |

## Original preservation baseline

The private ignored baseline was created exclusively in a read-only repeatable-read transaction before browser or write activity. UTC JSONB full-row digests use deterministic C-collation ordering. It includes the migration ledger and an OWNER-only digest. The snapshot captured 21 application tables, 24 foreign keys and zero orphans. It recorded one active OWNER, six sessions, 13 audit events, no activation or media records, and no customer, inquiry, supplier, quotation, booking or financial records. It includes five tours, 46 itinerary days, 14 destinations, seven experiences and three journal posts.

All three tracked logo files were inventoried by relative path, byte size and SHA-256. The default development media directory was absent. The historical Phase 04D aggregate-digest limitation and the Phase 04F and Phase 04G authentication timestamp and login explanations remain in the [Phase 04G integrity report](DATABASE_INTEGRITY_REPORT.md).

The Phase 05A closing comparison matched 20 of 21 application table digests, the migration ledger, all 24 relationship summaries and all three logo digests. Session still contained six rows. One `lastActivityAt` value was later than the baseline capture, with no revocation timestamp after capture. The baseline retains an aggregate Session digest, so it cannot establish that every other session field matched. Phase 05A used read-only development connections and did not run browser workflows or authenticate against development.

## Exact proposal and rehearsal

- [Prisma schema patch](proposals/phase05a-schema.patch) applies to the approved starting schema. It can be checked with `git apply --check --unidiff-zero docs/proposals/phase05a-schema.patch`. The proposed schema passed Prisma validation. The active application schema was not changed.
- The initial SQL had SHA-256 `c34c9e849a3f76f1b897a68de4819cfd80d1a4a4056c20645dedb36dba736db8`. That version is retained privately with its rehearsal evidence. The conditional approval required a 0–5 evaluation scale. The [revised SQL](proposals/phase05a-crm-suppliers.sql) lowered each of the five score bounds from 1 to 0 and added explicit transaction boundaries for Prisma deployment. The revised bytes, with SHA-256 `67363b34f53ad62ec706eec13bcf1b6aed77c1bb2d423928a923eddd2a22abdc`, required separate approval, which the owner subsequently granted. Use the new inquiry enum values only after commit.
- The rehearsal verified a dedicated local isolated database, the `public` schema, empty application tables and the matching migration ledger before adding three synthetic legacy records. It ran the exact proposal inside a transaction. All 22 original-column digests matched, including the ledger. The proposed catalog contained 32 application tables and 52 validated foreign keys. The legacy inactive supplier mapped to the new inactive lifecycle while retaining its original flag.
- Five checks confirmed rejection of missing customer contact, a budget without currency, assignment to a missing user, a second active primary contact and a negative rate. Rollback restored the original isolated digests and removed the proposed tables. Application workflows and full concurrency tests belong to later checkpoints.

## Conditional approval review

The full SQL review found no table or column drops, data deletion, cascading deletes or changes to existing financial relationships. It makes Customer email nullable and adds a contact requirement for new and updated rows. The only explicit backfill sets the new Supplier lifecycle from the original inactive flag. At the conditional approval checkpoint, the proposed Prisma schema validated and development still had three applied migrations. The final staged review confirmed four applied development migrations and no reported schema drift.

The first revised rehearsal inadvertently committed the wrapper in the isolated test database. The harness then stopped on its original-column digest assertion. Before cleanup, the connection identity, migration ledger context and all application rows were checked. The only rows were the three rehearsal fixtures. A targeted inverse restored the original isolated schema and 24 foreign keys and removed those fixtures. Development was untouched.

The corrected harness verified the candidate transaction boundaries, ran the exact DDL body inside a guarded rollback transaction and verified all 22 original-column digests. It tested 27 rejection cases covering all five score columns, cross-customer and cross-supplier links, completion consistency, date and budget ranges, primary contacts, verification rejection reasons and rate requirements. Zero scores, maximum scores and incomplete evaluations were accepted. Rollback removed the proposal and preserved the isolated starting digests. The historical rehearsal and the revised result are retained separately.

Following isolated cleanup and the corrected rehearsal, Vitest passed all 31 existing tests in seven files, including 20 PostgreSQL integration tests, with zero failures and skips. The run used the runner config loader and disposable media storage.

A fresh read-only preflight recorded per-session pseudonyms, activity timestamps and digests excluding activity in the private ignored verification directory. Business tables, schema, migration ledger and all three logo hashes matched the original Phase 05 baseline. A later sign-in accounts for one additional session and one additional successful-login audit event since the original Phase 05 capture. The earlier archive comparison showed only login/update timestamp changes on the existing OWNER and one activity timestamp difference across the five archived session rows. Two relationship counts rose by one and all 24 still had zero orphans. This does not resolve the historical aggregate Session digest limitation.

## Approved migration backup and recovery

The owner approved the revised checksum `67363b34f53ad62ec706eec13bcf1b6aed77c1bb2d423928a923eddd2a22abdc` and explicitly authorized the isolated recovery database for this restore. The local proposal file matched the approved hash. Prisma Migrate supports explicit `BEGIN` and `COMMIT` for PostgreSQL SQL migrations. The installed application uses Prisma 7.10.1 and PostgreSQL 17.12. [Prisma Migrate transaction behavior](https://www.prisma.io/blog/prisma-migrate-dx-primitives)

Development identity was verified as `ceynature_tours`, schema `public`, on loopback port 5432 with PRELAUNCH active. The separately authorized `ceynature_auth_test_04f_recovery_f2ac93b8` matched its expected identity on the same local server. It had zero public relations and zero other clients before restoration.

A repeatable-read database transaction held SHARE locks on all 22 original tables, including the migration ledger, during the baseline, dump and restore verification. The dumper imported that exact PostgreSQL snapshot. The private ignored archive was 69,423 bytes and had SHA-256 `5e431f19f96cbcb5908ca1140f3dad641ba4f78f017d4c7f565cfd41798b89c1`. The dump took 152 ms. The verified restore took 274 ms and matched all 22 table digests and all 24 foreign-key summaries, including OWNER, sessions, media and financial relationships. Recovery used a rollback transaction, then verified that the isolated database returned to empty. The development snapshot still matched while locks were held. All three original logo digests matched and there was no development private media directory. The original Phase 05 baseline and earlier recovery evidence were retained.

The locks were released after recovery verification. An active local API listener and an open development database client blocked deployment at that checkpoint.

At the resume checkpoint, neither port 4000 nor port 5173 had a listener. One pgAdmin 4 database browser connection to development remained open on loopback, PostgreSQL PID 23416. It was idle with no transaction. The connection was left intact. The read-only resume check matched all 22 table digests, all 24 relationship summaries, all three logos and the retained backup checksum. The approved migration checksum matched as well. Deployment was paused at that checkpoint until the pgAdmin client disconnected and a writer-free precheck could pass.

At the next resume checkpoint, the pgAdmin connection was gone and the initial port check was clear. The deployment preflight then detected a Node process listening on port 4000, Windows PID 21084, and stopped before the schema patch or migration copy. The follow-up read-only snapshot again matched all 22 table digests, 24 relationship summaries and three logo hashes. Both the retained backup and the approved migration checksums matched. No other PostgreSQL development client was connected during that snapshot. The backend listener must stay stopped through the deployment and preservation checks.

## Development deployment and preservation

After the owner stopped the backend and its watcher, the process, listener and database-client checks passed. Development matched the existing locked backup baseline, so the verified backup was reused. The guarded deployment confirmed the exact approved checksum on the proposal and its byte-for-byte migration copy immediately before running Prisma `migrate deploy`. PostgreSQL 17 remained running and the application listeners stayed stopped through integrity verification.

Prisma applied only `20261204153000_phase05a_crm_suppliers`. All 21 original application table digests matched on their original columns. The original three ledger rows matched and a fourth held the approved checksum. The existing OWNER, administrative accounts and all seven sessions matched the fresh pre-migration snapshot. All 24 original relationship summaries matched. The new catalog has 32 application tables and 52 validated foreign keys with zero orphans. All five deployed evaluation constraints allow scores from 0 to 5. All three original logo digests matched. The private development media root remained absent.

Prisma validation, generation, migration status and schema diff passed. The authorized synthetic database received the same migration separately. The authorized recovery database remained empty after its earlier rollback restore. The historical rehearsal incident and Session digest limitation above remain separate from the successful fresh migration comparison.

At the later staged review, the original-column comparison found differences only in User, Session and AuditLog. Compared with the pre-migration backup, the database had one additional session, one existing session with an updated revocation timestamp, and two additional audit events, one successful sign-in and one session revocation. The OWNER row differed only in login and update timestamps. The original audit rows remained intact. These later authentication changes are separate from the seven-session migration checkpoint. The review again found 52 validated foreign keys with zero orphans and matched all three logo hashes.

## Constraints and recovery

New relational links restrict deletion. Composite foreign keys keep inquiry communications and follow-ups on the same customer, and supplier rates and observations on the same supplier as their service. Currency and monetary amounts are explicit, with PostgreSQL decimal types and date or timestamp columns appropriate to the field. Appointment deadlines use UTC instants. Separate date fields preserve inclusive date ranges.

Indexes support customer lifecycle and phone lookup, assignment and source filters, due-date queues, supplier filters and parent-scoped history pagination. The partial primary-contact index enforces one active primary contact per supplier. Cross-row transitions, role checks, overlapping rate activation and stale-write controls require the service transactions defined in the architecture proposal.

Existing identifiers and legacy fields are preserved. New inquiry fields remain nullable where historical values are unknown. The customer contact constraint applies to new and changed rows. The proposal leaves validation of any pre-existing invalid contact rows to a separately reviewed remediation. An inactive supplier's new lifecycle is backfilled from the existing flag. Development has no applicable rows at baseline.

After explicit approval, take a fresh private database backup and verify an isolated restore before applying the approved SQL. A failed transactional apply rolls back. After a committed migration, use owner-approved forward correction or recovery into a separately verified target. Compare original-column digests, schema, relationships and assets before accepting the result. The current development database must never be overwritten by a rehearsal.
