# CRM operations

OWNER and ADMIN can access Customers, Inquiries and Follow-ups in the admin workspace. EDITOR cannot reach the screens, options API, records or business dashboard. For PRELAUNCH, the backend permits writes only when its live connection matches the authorized isolated local synthetic database. The development database is available for authorized reads.

Customer creation requires a name and email or international phone number. Shared contacts trigger a duplicate warning and can still be saved. The customer detail omits legacy JSON fields and shows related inquiries, manual communications and follow-ups. OWNER can archive and restore customers. An archived customer remains visible to authorized staff and cannot receive new operational work.

The inquiry workspace accepts travel dates, party sizes and optional decimal budget bounds with a currency. Status and assignment use separate operations, with concurrency checks and history. OWNER can reopen a closed inquiry with a reason. The public inquiry route is unavailable. [Transition matrix](PHASE_05_ARCHITECTURE.md)

Communications store concise manual notes. Staff can append a correction linked to the original. The customer and inquiry views keep related communications and follow-ups scoped to the same customer. Follow-ups use Asia/Colombo business dates and UTC instants. Due-today, upcoming and overdue filters derive from task state and due time. No delivery or reminder job runs.

The [business dashboard](http://localhost:5173/admin/business) shows current counts, the operational pipeline, follow-up queues, supplier summaries and a small allowlisted activity feed. Full audit-log access remains OWNER-only.
