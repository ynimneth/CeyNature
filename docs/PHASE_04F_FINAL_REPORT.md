# Phase 04F final report

**PHASE 04F COMPLETE AND TECHNICALLY VERIFIED.**

## Implementation

- Private media management includes bounded raster upload, metadata, authenticated WebP delivery, storage reconciliation, and OWNER-only archive and restore. The protected picker assigns or clears managed covers on editable tours, destinations, experiences and articles. Existing public assets and legacy references remain in use. [Media management](MEDIA_MANAGEMENT.md) · [Storage](MEDIA_STORAGE.md)
- OWNER user and session management includes profile and role edits, enable and disable, recent session-bound reauthentication, individual and bulk revocation, credential issuance and reset, and self-service password change. Non-OWNER accounts start disabled. The activation marker blocks normal sign-in until an enabled account redeems its credential. [User management](USER_MANAGEMENT.md)
- OWNER audit access is read-only, searchable and paginated. Its server response never selects raw historical metadata. The dashboard shows media counts to authorized users and user counts and recent audit labels to OWNER only. [Audit logs](AUDIT_LOG_MANAGEMENT.md)

## Approval, dependencies and migration

Installed the approved exact versions of `multer@2.5.0`, `sharp@0.35.6` and development-only `@types/multer@2.3.0`. Registry engine, license, integrity and upstream information were checked first. The lockfile adds the approved packages and their dependency trees. npm audit found zero vulnerabilities. Sharp loaded on Node 26.13.1 Windows x64, decoded a synthetic PNG, re-encoded it to WebP, and rejected an input over the configured pixel limit.

Prisma validated the approved schema. Migration `20261202223000_phase04f_media_activation` used the exact reviewed [SQL](proposals/phase04f-additive.sql) with SHA-256 `9ab67338f8d00c0cc5a021a1acb3bbe19e5bb73d6856290970537173e3102339`. The migration and activation safeguards passed on the verified isolated database before the development apply.

The original baseline remains in the ignored `node_modules/.ceynature-verification/phase04f-before.json`. A separate pre-migration checkpoint and custom backup were captured and verified. Restoring the backup in a rollback transaction on a dedicated empty recovery database matched all 19 digests and migration history. The rehearsal left the recovery database empty. The development datasource matched its original Prisma schema before apply. Exactly one migration was applied. The development schema is current, validated and its client was regenerated.

## Preservation

Immediately after migration, all 19 original-column digests matched the pre-apply checkpoint. Final original-column business digests and the OWNER projection still match the original baseline. The existing 18 foreign-key relationships and six new foreign keys have zero orphans. The final database has 5 tours, 46 itinerary days, 14 destinations, 7 experiences, 3 journal posts, 24 itinerary-to-destination links and one active OWNER. Existing managed cover columns remain null. MediaAsset and UserActivation are empty in development, with mutation fixtures kept isolated. All three logo hashes match.

A subsequent development Session digest differed. Comparing the restored backup with the live database proved all session fields other than lastActivityAt matched. Exactly one activity timestamp advanced after migration. The original baseline was retained. The historical Phase 04D aggregate-digest limitation is unaffected.

## Verification

| Check | Result |
| --- | --- |
| Existing baseline | 27 tests passed across 7 files |
| Isolated pre-apply activation gate | 29 tests passed, including activation and session races and audit rollback |
| Final test suite | 31 passed across 7 files, including 20 PostgreSQL integration tests. Zero failures or skips. |
| Lint, typecheck, frontend and backend builds | Passed. Vite emitted the existing non-failing Zod annotation warnings. |
| Prisma | Approved schema validates, migration history current, client generated |
| Dependency audit | Zero vulnerabilities |
| Public API smoke | Health, readiness, four public lists and sample details passed. Anonymous admin reads returned 401. Commercial POST probes returned 404 with PRELAUNCH enabled. |
| Edge | Isolated synthetic workflow covered media upload, image loading, metadata, cover selection and focus return, archive and restore, reauthentication, account enablement, one-time credential setup, editor denial and owner audit detail. Targeted checks covered 320, 360, 390, 768, 1024 and 1440 px. |

A separate read-only Edge run passed 11 public pages and four database-backed details. The changed-file secret scan checked 51 paths and found no exposed credentials, tokens, private keys, backups, or sensitive records. The private environment, media root, and verification directory are ignored.

Account mutations and redemption lock the User row. Session admission takes that same row through its conditional update and checks current role, password hash, enabled status and no activation marker. Redemption checks digest and expiry inside the transaction and consumes the marker together with the password, revocation and audit update. Tests cover duplicate redemption, replacement, disable and role races, expired and invalid credentials, cross-session reauthentication, owner protections and rollback after a forced audit failure.

## File inventory

- Added the Phase 04F migration, and updated Prisma schema, exact dependency pins and lockfile.
- Added admin media, user and audit routers, media and account services, and an audit label map. Updated auth admission, admin routing, dashboard queries, private cover projections, configuration and integration tests.
- Added the operations API client, media/account/audit workspaces and cover picker. Updated admin navigation, dashboard and draft editors.
- Added media, storage, user and audit guides. Updated the admin guide, API, auth matrix, assets, decisions, progress and phase plan. The reviewed SQL copy remains under docs/proposals.

## Owner review and limits

Run `npm.cmd run dev:backend` and `npm.cmd run dev:frontend` in separate PowerShell terminals. Use the existing development account for read-only review at `http://localhost:5173/admin/media`, `/admin/users` and `/admin/audit-logs`. Use the authorized isolated database and temporary media storage for uploads or account mutations. The isolated test command is documented in the [Phase 04B final report](PHASE_04B_FINAL_REPORT.md#re-run-on-windows-powershell).

Production reverse-proxy behavior, cross-process reauthentication key management, distributed rate limits, durable media storage and operational policies remain deployment work. Browser checks were targeted and used synthetic accounts. The owner has yet to complete manual acceptance. Nothing was staged, committed, pushed or deployed. Phase 04G awaits explicit approval.
