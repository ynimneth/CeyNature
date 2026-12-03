# Phase 04B authentication

## Owner setup on Windows

Run these commands in an interactive PowerShell window from the repository root. Keep the existing local `.env` and its PostgreSQL connection.

```powershell
npm.cmd install
npm.cmd run db:generate
npx.cmd prisma migrate status --config prisma.config.ts
npm.cmd run admin:bootstrap
```

Enter your full name and email, then enter and confirm a hidden 15–128 character passphrase. The command validates input, normalizes email, and creates the first OWNER and its audit event in the same transaction. A PostgreSQL transaction advisory lock serializes concurrent bootstrap attempts. An existing OWNER, including a disabled OWNER, causes the command to stop. Run the command locally and type credentials at its prompts.

Start the backend with `npm.cmd run dev:backend` in one terminal and the frontend with `npm.cmd run dev:frontend` in another. Open [Admin Portal](http://localhost:5173/admin/login). In local development, use the same hostname for frontend and API. To change the default API port or origin, set `VITE_API_BASE_URL` in `frontend/.env.local` and restart Vite.

## Passwords and sessions

Argon2id uses the pinned `argon2@0.45.2` library with unique salts, 19 MiB memory, two iterations and one lane. The service uses a dummy Argon2id digest for unknown emails. The Windows x64 hash and verification smoke test completed in approximately 51 ms combined on Node 26.13.1. Tune work factors against the production runtime before exposing login. The baseline parameters follow the [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

Login creates a fresh random 256-bit token and persists its SHA-256 digest. Login also updates last login and writes an audit event in the same transaction. A presented session belonging to the same user is revoked during rotation. Sessions expire after 12 hours or 30 minutes of inactivity. Authenticated requests check revocation, expiry, and current account status and role. Active sessions update their activity timestamp at most once a minute. Logout revokes the session and records audit events. Future account-management actions must revoke sessions on account disablement, password change or role change.

The host-only cookie has HttpOnly, SameSite=Lax, Path=/, and a 12-hour Max-Age. Local HTTP loopback uses `ceynature_session`. HTTPS environments use Secure and `__Host-ceynature_session`. The frontend holds the safe profile in React state, checks the server on refresh, and retrieves the CSRF token on demand. Browser storage is unnecessary.

Run `npm.cmd run admin:sessions:cleanup` to remove sessions whose absolute expiration passed at least seven days ago. The command leaves audit history intact and can be scheduled externally when needed.

## API and request protection

All paths use the `/api/v1/auth` prefix and standard API response envelopes with Cache-Control: no-store.

| Method and path | Request | Result |
| --- | --- | --- |
| POST /login | Trusted Origin, Content-Type application/json, X-Auth-Intent: login, email and password | 200 with name, email, ID and role plus the session cookie. Generic 401 for unknown accounts, incorrect passwords and disabled accounts. |
| GET /me | Session cookie | 200 with the safe profile or 401. |
| GET /csrf | Session cookie | 200 with an HMAC-derived CSRF token for that session or 401. |
| POST /logout | Trusted Origin and X-CSRF-Token for an active session | 200 with signedOut, revocation and cookie clearing. A repeat with an invalid or expired session clears the cookie and returns 200. |

Authentication request bodies are capped at 4 KiB. Invalid input returns 400, rejected origin or CSRF returns 403, and throttling returns 429 with Retry-After. Login's custom intent header and JSON requirement force cross-origin preflight. State-changing authenticated requests use an exact Origin check and a constant-time comparison of the session-bound CSRF token. The reusable middleware enforces both checks for future protected admin writes.

CORS approves only the configured `FRONTEND_ORIGIN` and the standard local Vite loopback origins in local HTTP development. Production requires an explicit HTTPS origin and a PostgreSQL URL. Use a same-origin HTTPS reverse proxy, route `/api/v1` to the private Express upstream, and serve the frontend entry page for `/admin` and `/admin/login`. Express does not trust forwarded headers. Configure IP rate limiting at the edge before public exposure. If trusted-proxy behavior is needed later, configure only known proxy hops and have the proxy replace inbound forwarding headers. Never log bodies, credentials or cookies.

The current limiter counts up to five attempts per normalized account and 20 per source IP in 15-minute windows. It is bounded and process-local. Counts reset on process restart and are independent across instances. A shared limiter is required for multi-instance production.

## Permission matrix

| Permission | OWNER | ADMIN | EDITOR |
| --- | --- | --- | --- |
| Open the protected admin dashboard | Yes | Yes | Yes |
| Read recent dashboard audit activity | Yes | — | — |
| View tours and saved previews | Yes | Yes | Yes |
| Create and edit tour drafts and draft itineraries | Yes | Yes | Yes |
| Archive a tour draft or restore it to draft | Yes | — | — |
| View, create and edit destination, experience and journal drafts and previews | Yes | Yes | Yes |
| Archive or restore an eligible destination, experience or journal draft | Yes | — | — |
| View, upload, edit and select private media | Yes | Yes | Yes |
| Archive or restore media | Yes | — | — |
| Manage eligible users and sessions or view full audit logs | Yes | — | — |
| Edit drafts | Yes | Yes | Yes |
| Publish content | Yes | Yes | — |
| Manage users, roles and sensitive business settings | Yes | — | — |

Dashboard access, its activity permission and tour draft management are active. Publishing and account management remain future workflows. Audit logging covers owner bootstrap, login success and failure, logout, session revocation, role-based denial and tour mutations. Events use allowlisted action names, internal IDs where applicable, and no request data. Login failures carry no actor identifier.

## Verification and limits

The isolated PostgreSQL suite exercises bootstrap concurrency, credential failure uniformity, session rotation, expiry and revocation, cookie attributes, CSRF, CORS, throttling, safe profile fields, and owner-only permission enforcement. Set `AUTH_TEST_DATABASE_URL` to a dedicated local database named `ceynature_tours_test` or `ceynature_auth_test_*`, with the existing migrations applied and empty authentication tables. An unset or empty value skips the suite. See the [final verification report](PHASE_04B_FINAL_REPORT.md) for PowerShell commands and isolation checks.

Windows Edge browser checks covered public home rendering, backend readiness, unauthenticated redirection, keyboard focus, invalid credentials, network error feedback, synthetic login, refresh, logout, revoked-session redirection, password visibility and a 360 px layout. The browser test confirmed empty web storage and an HttpOnly session cookie. An interactive Windows bootstrap in the isolated database verified hidden password entry, normalized email, the OWNER role and the audit event. A separate check verified noninteractive bootstrap rejection. The owner subsequently confirmed successful bootstrap and sign-in. Production reverse-proxy behavior still needs verification in the deployment phase.


## Phase 04G

Phase 04G reconfirmed local session, CSRF, trusted Origin and reauthentication coverage. Use JSON for activation, password changes and reauthentication. Deployment TLS and proxy verification remain open. See the [security audit](ADMIN_SECURITY_AUDIT.md).
