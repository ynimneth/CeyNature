# V1.0 RC1 • controlling deployment settings, 20 December 2026

Use repository root and only the frozen cloud allowlist. No provider activation. For a later [Render Web Service](https://render.com/docs/web-services) select Node, manual deploy only, one process, provider PORT (default 10000), no public static directory. The first trial uses a [Private Service](https://render.com/docs/private-services) with PORT explicitly set to 10000, no public hostname and TCP probe. Keep the runtime server, generated client, frontend/dist including .vite/manifest.json and installed production dependencies together. Never expose backend/dist or the repository as static files.

- Pin NODE_VERSION=24.24.0, a [Render-supported Node version](https://render.com/docs/node-version) in the [Node 24 LTS line](https://nodejs.org/en/download/archive/v24.24.0). Reconfirm security patch status before authorization.
- Build command is `npm ci --include=dev && npm run db:generate && npm run build`. No migrations or seeds in build or startup. No static review build. Keep production secrets out of build and avoid leaking them via install hooks or VITE variables. Confirm runtime-only injection support before proceeding. If unavailable, require a separately reviewed prebuilt immutable artifact.
- Start command is `npm run start:production`. Assign all mandatory variables listed in the hosted overlay below. Bind 0.0.0.0 only in hosted mode. No wildcard proxy. No runtime test flags. Optional numeric limits MEDIA_MAX_UPLOAD_BYTES, MEDIA_MAX_IMAGE_PIXELS and MEDIA_STORAGE_MAX_BYTES have the existing defaults below.
- Use [paid disk](https://render.com/docs/disks) at /var/data. Only mounted files persist. Create ceynature-private owned by the service UID with 0700 at runtime before first startup, verify free capacity and owner access. No fallback to ephemeral storage. Disk unavailable to build. Plan maintenance downtime.
- Health paths /api/v1/health and /api/v1/health/ready. Start with TCP plus independent in-service readiness probes. Provider HTTP checks require verified canonical Host and forwarding compatibility. Follow [controlled plan](CONTROLLED_CLOUD_VERIFICATION_PLAN.md) before any external exposure.

Earlier preview-only statements apply to local-preview exclusively.
# Current deployment configuration • proposed, no resources created

Use the 19 December hosted overlay below for the final service. Build in a clean private runner with no runtime secrets. Pin the revalidated Node 24 LTS patch, install from the root lock with npm ci --include=dev, run npm run db:generate and npm run build. Start with npm run start:production from root. Use /api/v1/health for liveness and /api/v1/health/ready for traffic gating. Keep PRELAUNCH_MODE=true and automatic deploy disabled. Use provider PORT, dedicated direct TLS database, owner-private mounted volume and trusted proxy settings only after verifying ingress. Never inject desktop or disposable credentials. No Render deployment manifest that could auto-provision infrastructure is enabled.
# Production environment reference • Naturally Extraordinary V1.0


Evidence guide for 18 December 2026. Acceptance (local FINAL_SYSTEM_ACCEPTANCE_REPORT.md) separates historical and owner evidence from current source, mock and local results. No live database reads, authenticated writes or cloud checks ran. Future steps and estimates are proposals pending approval. [Open gates](FINAL_RELEASE_BLOCKER_REGISTER.md) block deployment.

## Current compiled contract • source and local smoke

Use the root package. npm run start:production executes node backend/dist/server.js. Inject server values at runtime. Compiled startup does not load project dotenv. Never copy the local environment into CI or an image. None of these values can unlock hosted operation today.

|Setting|Current validation or default|Future owner-approved configuration|
|---|---|---|
|NODE_ENV|production required for compiled entry|production|
|DEPLOYMENT_MODE|local-preview only|New explicit hosted profile with independent validation required|
|TRUST_PROXY|false only|Verify ingress identity, hop chain and header replacement before narrow trust. Never trust all|
|PORT|Canonical decimal 1–65535, loopback listener|Use injected PORT on all interfaces only in approved service|
|PRELAUNCH_MODE|literal true|Keep true, fail closed on missing or false|
|FRONTEND_ORIGIN|exact canonical HTTPS DNS origin, no path or trailing slash|One verified hostname, also authoritative public origin. No separate public setting. Reject aliases for API writes|
|DATABASE_URL|PostgreSQL credentials and loopback, exact manual test database, no query or fragment|New isolated runtime secret with verified TLS and remote identity enforcement. Current validator incompatible. Separate migration secret outside service|
|MEDIA_STORAGE_DIR|.media-storage default|Absolute private mounted directory outside build and static roots, fail startup on missing mount or unsafe permissions|
|MEDIA_MAX_UPLOAD_BYTES|1024–10485760, default upper bound|Start within measured capacity|
|MEDIA_MAX_IMAGE_PIXELS|1024–32000000, default upper bound|Load test peak native memory before setting|
|MEDIA_STORAGE_MAX_BYTES|1048576–10000000000, default 536870912|Keep below usable disk with reserve and alerts|
|VITE_API_BASE_URL|development only|Omit. Same origin /api/v1. Never put secrets in VITE variables|
|NODE_VERSION|provider build selection, no root engine pin|Trial 24.24.0 after clean Linux verification|

Session settings are code constants. No shared JWT secret, cookie domain, logging level or CORS wildcard needed. Production uses __Host-ceynature_session with Secure, HttpOnly, SameSite=Lax and Path=/, 30-minute idle and 12-hour absolute caps. Local HTTP preview cannot certify HTTPS cookie or origin flows. No trusted forwarded headers or HSTS in preview. Enforce HTTPS at ingress, validate host, scheme and exact Origin, test CSRF and redirects before enabling HSTS.

Use provider secret storage restricted by role, separate build, migration, recovery and runtime identities. Require MFA and owner-controlled recovery. Rotate after exposure or operator change, revoke sessions on recovery. Redact headers, parameters, tokens, paths and payloads from provider logs. Keep private keys, dumps, uploads and local test configuration outside Git and artifacts. Missing DB configuration and unknown profile exited 1 with generic errors. A syntactically valid configuration can start without connectivity. Gate traffic on readiness and independently verify grants and storage.

## 19 December 2026 • hosted overlay supersedes preview-only assertions

Local-preview rules above remain in place. To select the new separate branch all of these must be present in a production process. No dotenv fallback. Do not configure a live service in this phase.

|Variable|Hosted contract|
|---|---|
|NODE_ENV, DEPLOYMENT_MODE, PRELAUNCH_MODE|production, hosted, true respectively|
|PORT|Provider canonical decimal port 1–65535. Only this profile binds 0.0.0.0|
|FRONTEND_ORIGIN|https://ceynaturetours.com exactly|
|TRUST_PROXY|explicit|
|TRUSTED_PROXY_IPS|Comma-separated exact trusted ingress IPv4 addresses without spaces, maximum 32, no wildcard or CIDR. Never use client or outbound service addresses|
|PRODUCTION_DB_HOST, DATABASE_URL|Direct endpoint pin and isolated credential per [database guide](PRODUCTION_DATABASE_INITIALIZATION_GUIDE.md)|
|MEDIA_STORAGE_DIR|/var/data/ceynature-private under a mounted /var/data. See [storage](PRODUCTION_MEDIA_AND_RECOVERY_GUIDE.md)|

Bootstrap-only CONFIRM_EMPTY_PRODUCTION must be absent from web runtime. Never set test variables in production. Existing upload limits and quota apply. Require independent provider proof of stable exclusively trusted proxy addresses, header overwriting, private network isolation and TLS termination before setting the allowlist. No observed Render hop contract is assumed. If unavailable, keep deployment blocked and request a separately reviewed ingress design.
