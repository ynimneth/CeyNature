# Production readiness gaps

| Area | Local status | Remaining production work | Local acceptance impact | Launch impact |
|---|---|---|---|---|
| HTTPS and proxy | Secure-cookie headers covered in integration; local traffic used HTTP | Verify TLS, allowed origins, explicit trusted proxies, forwarded-client identity, and deployed cookie behavior in launch preparation | Deployment-specific | Blocks launch |
| Throttles and reauthentication | Process-local controls | Verify single-instance assumptions or approve a shared design before horizontal scaling | Deployment-specific | Blocks unverified multi-instance launch |
| Backups and storage | Small local database rollback restore and coordinated synthetic media recovery passed | Approve durable encrypted retention, restricted access and recovery ownership. Repeat on the production configuration and representative data. | Local rehearsal passed | Blocks launch |
| UI, accessibility and performance | Integrated local Edge workflow, representative keyboard and responsive checks, and populated API timings passed | Complete owner manual review and assistive-technology checks where available. Repeat performance verification with the deployment configuration and representative production data. | Owner review pending | Blocks launch until reviewed |
| Business and publishing | PRELAUNCH active; commercial and publishing routes unavailable | Obtain owner, regulatory, operational and business authorization in their respective phases | Outside Phase 04G features | Blocks commercial launch |
| Audit history | Application offers read-only audit access and projects safe fields | Define retention, access controls, monitoring and incident response. Privileged database access can modify the ledger. | Deployment-specific | Operational gate |

Phase 05 business writes are limited to the authorized isolated synthetic database. Real customer intake and approved supplier use require separate owner authorization, privacy and retention procedures, and verification of applicable supplier legal and safety evidence. Local planning eligibility and dated availability observations carry no booking authority.
