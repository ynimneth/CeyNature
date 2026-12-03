# Administrative integration audit

The isolated suite covers login through revocation, dashboard visibility, tour draft and itinerary writes, destination relationships, destination/experience/journal workflows, activation lifecycle and races, private audit projection, and media attachment and lifecycle. New assertions cover JSON media type enforcement and synthetic media-file recovery. Tests scope both application and integration connection settings to the isolated database.

Media upload writes two derivatives and records metadata and audit together. Its failure handler checks for an ambiguous commit before deleting files. Media attachment and lifecycle operations lock the target media row. The application uses reconciliation to report filesystem/metadata mismatches. Synthetic recovery verified derivative delivery by the service against the isolated metadata. It used the existing fixture database for that metadata check.

The public catalog preserves legacy demonstration drafts. Managed drafts use creation audit events to identify private content; the public read transaction filters those records and private destinations linked from itineraries. Any offline content import needs to preserve this distinction. The existing direct database fixture in the media test exercises the demonstration projection and excludes managed cover identifiers. Separate content tests exercise exclusion of API-created drafts.

## Focused Edge workflow

The workflow verified the actual PostgreSQL database and public schema, empty fixture tables, backend PRELAUNCH and a fresh private storage directory before writes. The synthetic OWNER created an EDITOR after reauthentication. The browser confirmed disabled redemption failed, explicit enablement allowed one redemption, and the credential could not be reused. The EDITOR signed in, uploaded a PNG through the multipart form and rendered its private WebP derivative. A request without browser credentials could not retrieve the thumbnail.

The EDITOR created a destination and tour through the forms, reordered two itinerary days, associated the destination, attached the uploaded image and opened the saved private preview. The public tour and destination detail requests returned 404. The EDITOR saw no tour archive or restore control. Earlier automated cases exercise server-side lifecycle permissions. Experience and journal creation and edits also passed through their forms.

The browser verified self-service password change and a sign-in with the new password. The OWNER received visible archive rejection for the referenced image and destination, then archived and restored the eligible tour. The role change to ADMIN, subsequent sign-in, OWNER bulk session revocation and deactivation passed in the isolated flow. Earlier three-role smoke checks retained the direct Users and Audit Logs restrictions.

The OWNER audit list rendered after the workflow, and the isolated event ledger contained the checked content, media, account and password events. The dashboard showed one record in each of the four content cards, matching the fixture. The integrated scenario ended successfully. Earlier runs stopped on harness assertions that used the wrong button label, creation URL or dashboard heading. The final run used the actual UI and asserted the persisted account and session state.
