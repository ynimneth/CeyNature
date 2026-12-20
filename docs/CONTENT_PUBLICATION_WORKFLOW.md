# Single-record informational publication

Use the [46 individual review entries](FINAL_RELEASE_OWNER_CHECKLIST.md). All 29 editorial records and 17 photo subjects remain withheld. Visual acceptance is separate. Verify original source, rights, releases, crop and placement with [photo register](PUBLIC_IMAGE_LICENSE_REGISTER.md). Review exact text, destinations, dates, seasonality, itinerary, safety, legal wording and absence of commercial offers or personal data. Record an immutable external review ID for the approved revision and any bundled photos. No media library file can be published through this endpoint. The application cannot establish legal ownership from an assertion. Withhold the entire build if bundled images lack release clearance.

Hosted API only. No change to the approved interface. After authorization, an authenticated OWNER reviews the current private preview and submits one JSON object via same-origin POST /api/v1/admin/publication with the existing session and X-CSRF-Token. Use a reviewed authenticated client, never paste credentials into tickets. No bulk operation.

|Field|Value|
|---|---|
|kind|tours, destinations, experiences or journal|
|id and slug|Exact record UUID and slug|
|version|Exact current updatedAt UTC ISO timestamp including milliseconds|
|action|PUBLISH or WITHDRAW|
|Only for PUBLISH|approvedFacts, approvedImageRights and informationalOnly must all be true. reviewId is 6–64 uppercase letters, digits or hyphens|

Publishing requires DRAFT, validated editorial fields, no private covers or legacy images, and a complete ordered itinerary with published linked destinations for tours. Review every linked destination again immediately before approval. Publication and withdrawal compare the version, update status and audit together in a serializable transaction. The review identifier is an owner attestation, not a rights registry lookup. Withdrawal requires PUBLISHED and returns the record to DRAFT. Withdraw dependent published tours first. Journal withdrawal clears publication time. Reapproval requires a new review. On conflict reload, review and reconcile audit entries before any retry. Never bypass status checks with SQL.

Before release rehearse anonymous, ADMIN, EDITOR, invalid origin, CSRF, stale edits, linked drafts, simultaneous requests, missing approvals, malformed days, private attachments, audit failure rollback and successful publication and withdrawal in isolated staging. Confirm lists, search, counts and direct slug visibility after each transition. No production or manual catalog entry was published.
