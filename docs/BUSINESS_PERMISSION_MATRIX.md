# Approved Phase 05 business permissions

The owner approved shared OWNER and ADMIN access with no business access for EDITOR. Protected routes, dashboard projections and navigation enforce this policy. Existing Phase 04 permissions stay in force.

| Capability | OWNER | ADMIN | EDITOR |
|---|---|---|---|
| Read, create and edit customers and inquiries | Yes | Yes | No |
| Assign inquiries and manage allowed operational transitions | Yes | Yes | No |
| Record and correct communications, manage follow-ups | Yes | Yes | No |
| Archive or restore customers | Yes | No | No |
| Read and edit suppliers, contacts, services, rates and availability | Yes | Yes | No |
| Record verification evidence and evaluations | Yes | Yes | No |
| Approve or reject verification, suspend, archive or restore suppliers | Yes | No | No |
| Read business dashboard and safe scoped activity | Yes | Yes | No |
| View full audit logs | Yes | No | No |
| Permanently delete business records | No | No | No |

Authorized OWNER and ADMIN users share access to business records. Assignment governs work ownership and filters. Assignment does not establish tenant or row-level access boundaries. Only active, credential-ready OWNER or ADMIN users qualify for new assignments. Historical references persist after user deactivation.

The protected API reuses session authentication, CSRF, trusted Origin and server-side role guards. Direct EDITOR access returns 403. The existing admin dashboard excludes business totals. Navigation reflects the approved permissions.
