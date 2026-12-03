# Audit log management

Open [Audit logs](http://localhost:5173/admin/audit-logs) as OWNER. Search safe action labels and identifiers, filter by action, entity, actor and date, and page through newest-first results. Event detail shows the action label, timestamp and validated identifiers.

The server selects and maps allowlisted response fields. It excludes raw metadata, including unexpected historical values, and maps unknown actions and entities to generic labels. Media, user, activation, password and session events use safe identifiers. The dashboard also shows safe recent labels to OWNER only.

The API exposes read-only GET list, filter options and detail under `/api/v1/admin/audit-logs`. It offers no edit, delete or truncation operations. Retain content creation markers required for draft privacy. Application-level append-only behavior is not cryptographically tamper-proof and does not protect against privileged database administrators. Production retention and immutable storage remain deployment decisions.


## Phase 04G

The current isolated suite verifies OWNER-only access, read-only routing and safe historical field projection. Database privilege and operational retention remain separate from application-level access controls.
