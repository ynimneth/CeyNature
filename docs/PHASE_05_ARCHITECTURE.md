# Phase 05 architecture and approved business rules

Reuse the existing Express API, Prisma repositories, Zod validation, React admin layout and permission middleware. Keep the CRM and supplier features on protected admin routes. Use the existing response and pagination envelopes, bounded list filters, stable secondary sort keys and explicit field projections. Put transition rules in services and write related business history and allowlisted audit events in the same transaction. No new dependencies are proposed.

```mermaid
erDiagram
    CUSTOMER ||--o{ INQUIRY : has
    CUSTOMER ||--o{ CUSTOMER_COMMUNICATION : has
    CUSTOMER ||--o{ FOLLOW_UP_TASK : has
    INQUIRY |o--o{ CUSTOMER_COMMUNICATION : contextualizes
    INQUIRY |o--o{ FOLLOW_UP_TASK : contextualizes
    INQUIRY ||--o{ INQUIRY_STATUS_HISTORY : records
    INQUIRY ||--o{ INQUIRY_DESTINATION : prefers
    INQUIRY ||--o{ INQUIRY_EXPERIENCE : prefers
    DESTINATION ||--o{ INQUIRY_DESTINATION : references
    EXPERIENCE ||--o{ INQUIRY_EXPERIENCE : references
    USER |o--o{ INQUIRY : assigned
    USER ||--o{ FOLLOW_UP_TASK : assigned
    DESTINATION |o--o{ SUPPLIER : serves
    SUPPLIER ||--o{ SUPPLIER_CONTACT : has
    SUPPLIER ||--o{ SUPPLIER_SERVICE : provides
    SUPPLIER ||--o{ SUPPLIER_RATE : records
    SUPPLIER ||--o{ SUPPLIER_AVAILABILITY : records
    SUPPLIER ||--o{ SUPPLIER_VERIFICATION : reviews
    SUPPLIER ||--o{ SUPPLIER_EVALUATION : evaluates
    SUPPLIER_SERVICE |o--o{ SUPPLIER_RATE : qualifies
    SUPPLIER_SERVICE |o--o{ SUPPLIER_AVAILABILITY : qualifies
```

## Approved CRM rules

Use the existing UUIDs and inquiry references. New customers require a name and at least one approved contact method. Normalize email and international phone numbers for duplicate warnings, preserving shared contact details. Store only operational preferences. Keep marketing consent unset by default. Exclude identity documents, payment identifiers, and health or disability data. OWNER archive preserves history and blocks new inquiries, communication records and follow-ups for the archived customer. Restoring returns it to active after validation. Existing open work can be closed safely.

New inquiries need an active customer. The service derives party totals, enforces compatible travel dates and preserves unknown budget bounds as null. Manual source classification carries no delivery or submission behavior. An assigned user must be active and credential-ready. Historic commercial inquiry statuses remain readable if present and unavailable as Phase 05 transition targets.

| Current inquiry state | Proposed next states |
|---|---|
| NEW | CONTACTED, ON_HOLD, CLOSED_LOST, CANCELLED |
| CONTACTED | REQUIREMENTS_GATHERING, ON_HOLD, CLOSED_LOST, CANCELLED |
| REQUIREMENTS_GATHERING | CONTACTED, AVAILABILITY_CHECK, ON_HOLD, CLOSED_LOST, CANCELLED |
| AVAILABILITY_CHECK | REQUIREMENTS_GATHERING, READY_FOR_QUOTATION, ON_HOLD, CLOSED_LOST, CANCELLED |
| READY_FOR_QUOTATION | AVAILABILITY_CHECK, REQUIREMENTS_GATHERING, ON_HOLD, CLOSED_LOST, CANCELLED |
| ON_HOLD | REQUIREMENTS_GATHERING, CLOSED_LOST, CANCELLED |
| CLOSED_LOST, CANCELLED | REQUIREMENTS_GATHERING with OWNER approval |
| Legacy commercial states | Read-only in Phase 05 |

Require a concise operational reason for hold, cancellation, closure and reopening. Use optimistic concurrency and transactional history. Enter manual communications as short summaries with an authenticated recorder. Append a correction referencing the original entry and retain both entries. For follow-ups, compare due instants in UTC and calculate business-day filters using `Asia/Colombo`. Only pending and in-progress work can be overdue.

## Approved supplier rules

Use the existing category taxonomy for suppliers and typed fields on one service model for category details. Keep the legacy supplier active flag synchronized in the service during the transition to the new lifecycle. OWNER may suspend, archive and restore. Restoring a supplier requires a fresh verification decision before planning eligibility returns.

Authorized users may record evidence for review. OWNER approval or rejection derives reviewer identity and time from the session and server. Treat missing applicable evidence, expired verification, suspended or inactive lifecycle, or unsuitable services as ineligible for planning. Verify category applicability with the owner before operational use. Use bounded evidence summaries and capture reasons. Keep review history. Derive expiry from the approved review and the business date. A planning result creates no reservation or availability guarantee.

Rates use exact decimal amounts, explicit currency, charging units and inclusive date bounds. Draft rates may overlap. In a transaction, lock the supplier row before activating a rate and reject overlaps for the same supplier, service scope, rate type, currency, unit and occupancy. Revision creates a new row linked to its predecessor and atomically supersedes the predecessor. Require confirmation before activation. Availability records are dated observations, including their source and recorder, and never reserve inventory.

Use the owner-approved 0–5 evaluation scale with 30% legal and safety readiness, 25% service quality, 20% price, 15% reliability and 10% communication. Compute the score out of 100 as the sum of each criterion divided by five and multiplied by its weight. Zero is a completed criterion value. A missing criterion leaves the evaluation incomplete. Record history, evaluator identity and notes. An evaluation score has no effect on the mandatory verification gate.

## PRELAUNCH boundary

Use synthetic data in a verified isolated database and media root. Phase 05 proposes no public CRM writes, outbound messaging, document uploads, real customer imports, finance workflows, or supplier integrations. The approved production launch gate remains separate. See the [proposed role policy](BUSINESS_PERMISSION_MATRIX.md) and [database proposal and rehearsal](PHASE_05_DATABASE_AUDIT.md).
