-- Proposal only. Review and test outside the Prisma migration directory.
CREATE TABLE "MediaAsset" (
  "id" TEXT PRIMARY KEY,
  "storageKey" TEXT NOT NULL UNIQUE,
  "originalName" TEXT NOT NULL,
  "sourceMimeType" TEXT NOT NULL,
  "byteSize" INTEGER NOT NULL,
  "thumbnailByteSize" INTEGER NOT NULL,
  "width" INTEGER NOT NULL,
  "height" INTEGER NOT NULL,
  "altText" TEXT NOT NULL,
  "caption" TEXT,
  "credit" TEXT,
  "rights" TEXT,
  "archivedAt" TIMESTAMP(3),
  "uploadedById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MediaAsset_storageKey_check" CHECK ("storageKey" ~ '^[0-9a-f]{32}$'),
  CONSTRAINT "MediaAsset_sourceMimeType_check" CHECK ("sourceMimeType" IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT "MediaAsset_size_check" CHECK ("byteSize" > 0 AND "thumbnailByteSize" > 0),
  CONSTRAINT "MediaAsset_dimensions_check" CHECK ("width" BETWEEN 1 AND 2400 AND "height" BETWEEN 1 AND 2400)
);

CREATE INDEX "MediaAsset_archivedAt_createdAt_idx" ON "MediaAsset"("archivedAt", "createdAt");
CREATE INDEX "MediaAsset_uploadedById_idx" ON "MediaAsset"("uploadedById");

ALTER TABLE "Tour" ADD COLUMN "coverMediaId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Destination" ADD COLUMN "coverMediaId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Experience" ADD COLUMN "coverMediaId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BlogPost" ADD COLUMN "coverMediaId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "Tour_coverMediaId_idx" ON "Tour"("coverMediaId");
CREATE INDEX "Destination_coverMediaId_idx" ON "Destination"("coverMediaId");
CREATE INDEX "Experience_coverMediaId_idx" ON "Experience"("coverMediaId");
CREATE INDEX "BlogPost_coverMediaId_idx" ON "BlogPost"("coverMediaId");

CREATE TABLE "UserActivation" (
  "userId" TEXT PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "tokenHash" TEXT NOT NULL UNIQUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UserActivation_tokenHash_check" CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "UserActivation_expiry_check" CHECK (
    "expiresAt" > "createdAt" AND "expiresAt" <= "createdAt" + INTERVAL '30 minutes'
  )
);
CREATE INDEX "UserActivation_expiresAt_idx" ON "UserActivation"("expiresAt");
