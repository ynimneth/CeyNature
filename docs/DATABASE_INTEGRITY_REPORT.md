# Phase 04G database integrity

The original private baseline used a PostgreSQL read-only repeatable-read transaction and UTC serialization. It sorted complete JSONB row representations with C collation and recorded SHA-256 per table, lifecycle counts and foreign-key summaries. File evidence covers scoped paths, sizes and digests. The baseline was created exclusively and retained.

The source has 21 application tables, 24 foreign-key constraints and zero orphaned references. The migration ledger contains three completed migrations. Prisma schema diff returned no differences. The Phase 04F migration and its approved SQL copy match SHA-256 `9ab67338f8d00c0cc5a021a1acb3bbe19e5bb73d6856290970537173e3102339`. No schema or migration change was made.

| Table | Before | After | Full-row digest |
|---|---:|---:|---|
| AuditLog | 12 | 12 | Match |
| BlogPost | 3 | 3 | Match |
| Booking | 0 | 0 | Match |
| BookingSupplier | 0 | 0 | Match |
| BusinessSettings | 1 | 1 | Match |
| Customer | 0 | 0 | Match |
| Destination | 14 | 14 | Match |
| Expense | 0 | 0 | Match |
| Experience | 7 | 7 | Match |
| Inquiry | 0 | 0 | Match |
| ItineraryDay | 46 | 46 | Match |
| MediaAsset | 0 | 0 | Match |
| NotificationJob | 0 | 0 | Match |
| Payment | 0 | 0 | Match |
| Quotation | 0 | 0 | Match |
| QuotationItem | 0 | 0 | Match |
| Session | 5 | 5 | One `lastActivityAt` advance verified |
| Supplier | 0 | 0 | Match |
| Tour | 5 | 5 | Match |
| User | 1 | 1 | Match |
| UserActivation | 0 | 0 | Match |
| _prisma_migrations | 3 | 3 | Match |

The active OWNER, audit history, session rows, content relationships and image references are included in the comparison. The original archive matched all baseline digests. In the final live check, five session records remained and exactly one `lastActivityAt` advanced. A row-by-row comparison against the restored archive matched every other session field. The request that caused the timestamp advance was not identified. All 24 relationship summaries matched, including 24 itinerary-to-destination links and zero orphans. All three tracked logos match. Development had no media records or files to restore.

The historical Phase 04D verification retains its original aggregate-digest limitation. The historical Phase 04F comparison attributed one post-migration session difference to a verified `lastActivityAt` advance. Both precede the Phase 04G snapshot.

## Focused completion comparison

The original baseline and the first Phase 04G comparison remain available in the ignored verification location. The continuation matched 18 of 21 original application digests, the schema inventory, the migration ledger and all three original logo digests. Development still contained no managed media rows or files. No backup or restore was repeated.

| Authentication table | Baseline count | Continuation count | Archive comparison |
|---|---:|---:|---|
| User | 1 | 1 | The existing OWNER record matched apart from `updatedAt` and `lastLoginAt`. |
| Session | 5 | 6 | One existing row differed solely in the previously verified `lastActivityAt` field. One additional session was present. |
| AuditLog | 12 | 13 | All original rows matched. The sole addition was `LOGIN_SUCCESS`. |

Read-only comparison used the retained archive's data stream and the live database. The new session and successful-login audit row increased the counts on their two user relationships by one each. The other 22 relationship summaries matched and all 24 reported zero orphans. Synthetic browser and performance records were confined to the isolated database.
