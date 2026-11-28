# Phased implementation
All phases local by default. Stop after each for owner review. Update docs/PROGRESS.md with actual results.
| Phase | Deliverables | Acceptance gate |
|---|---|---|
| 01 Foundation | Inspect tools/git, initialize frontend/backend, brand tokens, prelaunch config, README, env examples, lint/test scripts | Install, lint, typecheck, build, health endpoint; no secrets |
| 02 Public UI | All public routes, five draft tours, reusable components, filters, demo tailor-made form | Responsive and keyboard checks, no broken links or live submissions |
| 03 Backend/DB | Prisma schema, migrations, synthetic seed, REST content APIs, validation | Local DB integration tests or explicit blocker; no destructive commands |
| 04 Admin/auth | Owner bootstrap, secure sessions, protected dashboard and content CRUD | Unauthorized requests rejected; CSRF/rate limits tested |
| 05 CRM/suppliers | Inquiry/customer CRUD, pipeline, supplier verification | Permission, validation and transition tests |
| 06 Operations/finance | Quotes/PDF, bookings, supplier allocations, payment records, expenses, reports | Decimal pricing, transaction integrity, prelaunch gates |
| 07 Automation | Local email, persistent jobs and reminders | No real sends; deduplication and retry tests |
| 08 Quality/SEO | Prerender, metadata, accessibility, performance, security, E2E, backup/restore | Actual measurements and risks documented |
| 09 Launch prep | Verify domain, authorization, supplier agreements, legal pages, assets, hosting terms and costs | Explicit owner approval before deployment or commercial activation |
| 10 Future | AI, multilingual, hosted checkout | Separate approved scope and budget |

## First session
Check Node/npm/git and existing files. Check PostgreSQL availability; if psql missing document installation or optional local Docker, do not block frontend. Choose compatible stable dependencies and record choices. Initialize Phase 01 only. Provide Windows PowerShell setup and run instructions. Do not start later phases automatically.
## Definition of done
Tests actually executed where possible, no secrets, accessible UI, clear documentation, no unauthorized commercial behavior. Report skipped tests, blockers, changes and next steps.
