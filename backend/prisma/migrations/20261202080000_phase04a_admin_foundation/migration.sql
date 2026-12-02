BEGIN;

ALTER TABLE "Session" ADD COLUMN "lastActivityAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "lastLoginAt" TIMESTAMP(3);

CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

-- Custom constraints are maintained in SQL because Prisma cannot model CHECK.
ALTER TABLE "User" ADD CONSTRAINT "User_email_normalized_check"
    CHECK ("email" <> '' AND "email" = lower("email") AND "email" !~ '[[:space:]]');

ALTER TABLE "Session" ADD CONSTRAINT "Session_tokenHash_sha256_check"
    CHECK ("tokenHash" ~ '^[0-9a-f]{64}$');

ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_changeMetadata_object_check"
    CHECK ("changeMetadata" IS NULL OR jsonb_typeof("changeMetadata") = 'object');

COMMIT;
