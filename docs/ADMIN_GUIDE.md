# Admin dashboard guide

From the repository root, start the backend in one PowerShell terminal and the frontend in another.

```powershell
npm.cmd run dev:backend
```

```powershell
npm.cmd run dev:frontend
```

Open [Admin login](http://localhost:5173/admin/login) and sign in with your existing account. Use [Authentication](AUTHENTICATION.md) if setting up the first owner on a separate installation.

| Dashboard capability | OWNER | ADMIN | EDITOR |
| --- | --- | --- | --- |
| View content counts and system status | Yes | Yes | Yes |
| Refresh dashboard data | Yes | Yes | Yes |
| View recent administrative activity | Yes | — | — |

- The four totals count all draft, published and archived records. The overview shows the counts per status. A zero count reflects an empty database category.
- The system panel reports the server PRELAUNCH flag and database connectivity confirmed by a successful dashboard response. If data fails to load, use **Retry**.
- **Refresh data** requests a new database snapshot. **View public site** returns to the customer website.
- On smaller screens, **Open navigation** opens a modal drawer. Use **Escape** to close it and return focus to the trigger. At the start of the page, the keyboard-revealed **Skip to dashboard content** link moves focus to the main content.
- Future modules appear as static **Soon** labels where relevant to the current role. Commercial operations stay disabled in PRELAUNCH.
- Open the account menu and select **Sign out** to revoke the session. An invalid session encountered by the dashboard returns you to sign-in.

## Owner review

Phase 04F adds [Media library](MEDIA_MANAGEMENT.md), [User management](USER_MANAGEMENT.md) and [Audit logs](AUDIT_LOG_MANAGEMENT.md). Use the authorized isolated database and a separate temporary storage root for mutation checks.

The Tours workspace supports draft creation, editing, itinerary management and protected previews. OWNER can also archive or restore a draft. See [Tour management](TOUR_MANAGEMENT.md) for workflows and safe testing instructions.

Destinations, Experiences and Travel Journal now support draft workflows. Sign in at `http://localhost:5173/admin/login`; the workspaces are `/admin/destinations`, `/admin/experiences` and `/admin/journal`. Use the existing development account for a read-only review of saved records. For mutation checks, use an isolated synthetic account and try create, edit, preview, archive and restore. The isolated PowerShell command is documented in the [Phase 04B report](PHASE_04B_FINAL_REPORT.md#re-run-on-windows-powershell).

Sign in with your existing account, confirm the counts and PRELAUNCH badge, and check that the recent activity timestamps and labels look correct. Refresh the dashboard, open and close the drawer at a narrow width, then sign out. Direct navigation back to [the dashboard](http://localhost:5173/admin) should return to sign-in.

For automated verification, use the PowerShell commands in the [Phase 04B final report](PHASE_04B_FINAL_REPORT.md) with the isolated test database. The dashboard API contract and final verification results are documented separately. [API contract](API.md#admin-dashboard) · [Phase 04C final report](PHASE_04C_FINAL_REPORT.md)


## Phase 04G

See the [Phase 04G report](PHASE_04G_FINAL_REPORT.md#r-owner-manual-review) for read-only owner review and isolated mutation tests.
