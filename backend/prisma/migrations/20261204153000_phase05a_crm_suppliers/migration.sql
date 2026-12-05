-- Phase 05A revised proposal. Apply only after explicit approval.
BEGIN;

-- CreateEnum
CREATE TYPE "CustomerLifecycle" AS ENUM ('ACTIVE', 'INACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SupplierLifecycle" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "InquirySource" AS ENUM ('WEBSITE', 'EMAIL', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'REFERRAL', 'PHONE', 'OTHER');

-- CreateEnum
CREATE TYPE "BusinessPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH');

-- CreateEnum
CREATE TYPE "ContactChannel" AS ENUM ('EMAIL', 'PHONE', 'WHATSAPP', 'FACEBOOK', 'INSTAGRAM', 'IN_PERSON', 'OTHER');

-- CreateEnum
CREATE TYPE "CommunicationDirection" AS ENUM ('INBOUND', 'OUTBOUND', 'INTERNAL');

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RateLifecycle" AS ENUM ('DRAFT', 'ACTIVE', 'SUPERSEDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "RateUnit" AS ENUM ('PER_ROOM_PER_NIGHT', 'PER_PERSON', 'PER_PERSON_PER_NIGHT', 'PER_VEHICLE_PER_DAY', 'PER_VEHICLE_PER_TRIP', 'PER_KILOMETER', 'PER_GUIDE_PER_DAY', 'PER_ACTIVITY', 'PER_GROUP', 'FLAT_RATE');

-- CreateEnum
CREATE TYPE "AvailabilityStatus" AS ENUM ('UNKNOWN', 'AVAILABLE', 'LIMITED', 'UNAVAILABLE', 'ON_REQUEST');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "InquiryStatus" ADD VALUE 'REQUIREMENTS_GATHERING';
ALTER TYPE "InquiryStatus" ADD VALUE 'READY_FOR_QUOTATION';
ALTER TYPE "InquiryStatus" ADD VALUE 'ON_HOLD';
ALTER TYPE "InquiryStatus" ADD VALUE 'CLOSED_LOST';

-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "accommodationPreference" TEXT,
ADD COLUMN     "crmStatus" "CustomerLifecycle" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "interests" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "internalNotes" TEXT,
ADD COLUMN     "preferredChannel" "ContactChannel",
ADD COLUMN     "preferredLanguage" TEXT,
ADD COLUMN     "travelStyle" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Inquiry" ADD COLUMN     "adults" INTEGER,
ADD COLUMN     "arrivalDate" DATE,
ADD COLUMN     "assignedToId" TEXT,
ADD COLUMN     "budgetMax" DECIMAL(14,2),
ADD COLUMN     "budgetMin" DECIMAL(14,2),
ADD COLUMN     "children" INTEGER,
ADD COLUMN     "departureDate" DATE,
ADD COLUMN     "flexibleDates" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priority" "BusinessPriority" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "receivedAt" TIMESTAMPTZ(3),
ADD COLUMN     "source" "InquirySource",
ADD COLUMN     "transportPreference" TEXT,
ADD COLUMN     "travelStyle" TEXT;

-- AlterTable
ALTER TABLE "Supplier" ADD COLUMN     "address" TEXT,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "destinationId" TEXT,
ADD COLUMN     "district" TEXT,
ADD COLUMN     "lifecycle" "SupplierLifecycle" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "serviceDescription" TEXT,
ADD COLUMN     "tradingName" TEXT,
ADD COLUMN     "website" TEXT;

-- CreateTable
CREATE TABLE "InquiryDestination" (
    "inquiryId" TEXT NOT NULL,
    "destinationId" TEXT NOT NULL,

    CONSTRAINT "InquiryDestination_pkey" PRIMARY KEY ("inquiryId","destinationId")
);

-- CreateTable
CREATE TABLE "InquiryExperience" (
    "inquiryId" TEXT NOT NULL,
    "experienceId" TEXT NOT NULL,

    CONSTRAINT "InquiryExperience_pkey" PRIMARY KEY ("inquiryId","experienceId")
);

-- CreateTable
CREATE TABLE "InquiryStatusHistory" (
    "id" TEXT NOT NULL,
    "inquiryId" TEXT NOT NULL,
    "actorId" TEXT NOT NULL,
    "fromStatus" "InquiryStatus" NOT NULL,
    "toStatus" "InquiryStatus" NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InquiryStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerCommunication" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "inquiryId" TEXT,
    "recordedById" TEXT NOT NULL,
    "channel" "ContactChannel" NOT NULL,
    "direction" "CommunicationDirection" NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "subject" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "correctionOfId" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerCommunication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FollowUpTask" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "inquiryId" TEXT,
    "assignedToId" TEXT NOT NULL,
    "completedById" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueAt" TIMESTAMPTZ(3) NOT NULL,
    "priority" "BusinessPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "FollowUpStatus" NOT NULL DEFAULT 'PENDING',
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FollowUpTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierContact" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "position" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "channel" "ContactChannel",
    "primary" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SupplierContact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierService" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "serviceArea" TEXT,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "capacity" INTEGER,
    "occupancy" INTEGER,
    "minimumAge" INTEGER,
    "mealPlan" TEXT,
    "vehicleCategory" TEXT,
    "luggageCapacity" INTEGER,
    "airConditioning" BOOLEAN,
    "durationMinutes" INTEGER,
    "noticeHours" INTEGER,
    "safetyNotes" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SupplierService_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierRate" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "serviceId" TEXT,
    "previousRateId" TEXT,
    "name" TEXT NOT NULL,
    "rateType" TEXT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "unit" "RateUnit" NOT NULL,
    "lifecycle" "RateLifecycle" NOT NULL DEFAULT 'DRAFT',
    "validFrom" DATE NOT NULL,
    "validUntil" DATE,
    "minimumQuantity" INTEGER,
    "occupancy" INTEGER,
    "taxTreatment" TEXT,
    "depositPercent" DECIMAL(5,2),
    "paymentTerms" TEXT,
    "cancellationTerms" TEXT,
    "inclusions" TEXT,
    "exclusions" TEXT,
    "sourceNotes" TEXT,
    "confirmedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SupplierRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierAvailability" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "serviceId" TEXT,
    "recordedById" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "AvailabilityStatus" NOT NULL,
    "quantity" INTEGER,
    "source" TEXT NOT NULL,
    "checkedAt" TIMESTAMPTZ(3) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierAvailability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierVerification" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "decision" "VerificationStatus" NOT NULL,
    "evidenceSummary" TEXT NOT NULL,
    "registrationAssessment" TEXT,
    "insuranceAssessment" TEXT,
    "safetyAssessment" TEXT,
    "reason" TEXT,
    "expiresOn" DATE,
    "reviewedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierEvaluation" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "evaluatorId" TEXT NOT NULL,
    "safetyLegal" INTEGER,
    "quality" INTEGER,
    "price" INTEGER,
    "reliability" INTEGER,
    "communication" INTEGER,
    "notes" TEXT,
    "evaluatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InquiryDestination_destinationId_idx" ON "InquiryDestination"("destinationId");

-- CreateIndex
CREATE INDEX "InquiryExperience_experienceId_idx" ON "InquiryExperience"("experienceId");

-- CreateIndex
CREATE INDEX "InquiryStatusHistory_inquiryId_createdAt_id_idx" ON "InquiryStatusHistory"("inquiryId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "InquiryStatusHistory_actorId_idx" ON "InquiryStatusHistory"("actorId");

-- CreateIndex
CREATE INDEX "CustomerCommunication_customerId_occurredAt_id_idx" ON "CustomerCommunication"("customerId", "occurredAt", "id");

-- CreateIndex
CREATE INDEX "CustomerCommunication_inquiryId_customerId_idx" ON "CustomerCommunication"("inquiryId", "customerId");

-- CreateIndex
CREATE INDEX "CustomerCommunication_recordedById_idx" ON "CustomerCommunication"("recordedById");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCommunication_id_customerId_key" ON "CustomerCommunication"("id", "customerId");

-- CreateIndex
CREATE INDEX "FollowUpTask_assignedToId_status_dueAt_id_idx" ON "FollowUpTask"("assignedToId", "status", "dueAt", "id");

-- CreateIndex
CREATE INDEX "FollowUpTask_status_dueAt_id_idx" ON "FollowUpTask"("status", "dueAt", "id");

-- CreateIndex
CREATE INDEX "FollowUpTask_customerId_dueAt_id_idx" ON "FollowUpTask"("customerId", "dueAt", "id");

-- CreateIndex
CREATE INDEX "FollowUpTask_inquiryId_customerId_idx" ON "FollowUpTask"("inquiryId", "customerId");

-- CreateIndex
CREATE INDEX "FollowUpTask_completedById_idx" ON "FollowUpTask"("completedById");

-- CreateIndex
CREATE INDEX "SupplierContact_supplierId_active_name_id_idx" ON "SupplierContact"("supplierId", "active", "name", "id");

-- CreateIndex
CREATE INDEX "SupplierService_supplierId_active_name_id_idx" ON "SupplierService"("supplierId", "active", "name", "id");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierService_id_supplierId_key" ON "SupplierService"("id", "supplierId");

-- CreateIndex
CREATE INDEX "SupplierRate_supplierId_lifecycle_validFrom_id_idx" ON "SupplierRate"("supplierId", "lifecycle", "validFrom", "id");

-- CreateIndex
CREATE INDEX "SupplierRate_serviceId_supplierId_idx" ON "SupplierRate"("serviceId", "supplierId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierRate_id_supplierId_key" ON "SupplierRate"("id", "supplierId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierRate_previousRateId_key" ON "SupplierRate"("previousRateId");

-- CreateIndex
CREATE INDEX "SupplierAvailability_supplierId_startDate_endDate_id_idx" ON "SupplierAvailability"("supplierId", "startDate", "endDate", "id");

-- CreateIndex
CREATE INDEX "SupplierAvailability_serviceId_supplierId_idx" ON "SupplierAvailability"("serviceId", "supplierId");

-- CreateIndex
CREATE INDEX "SupplierAvailability_recordedById_idx" ON "SupplierAvailability"("recordedById");

-- CreateIndex
CREATE INDEX "SupplierVerification_supplierId_reviewedAt_id_idx" ON "SupplierVerification"("supplierId", "reviewedAt", "id");

-- CreateIndex
CREATE INDEX "SupplierVerification_reviewerId_idx" ON "SupplierVerification"("reviewerId");

-- CreateIndex
CREATE INDEX "SupplierEvaluation_supplierId_evaluatedAt_id_idx" ON "SupplierEvaluation"("supplierId", "evaluatedAt", "id");

-- CreateIndex
CREATE INDEX "SupplierEvaluation_evaluatorId_idx" ON "SupplierEvaluation"("evaluatorId");

-- CreateIndex
CREATE INDEX "Customer_crmStatus_updatedAt_id_idx" ON "Customer"("crmStatus", "updatedAt", "id");

-- CreateIndex
CREATE INDEX "Customer_phone_idx" ON "Customer"("phone");

-- CreateIndex
CREATE INDEX "Inquiry_customerId_createdAt_id_idx" ON "Inquiry"("customerId", "createdAt", "id");

-- CreateIndex
CREATE INDEX "Inquiry_assignedToId_status_receivedAt_id_idx" ON "Inquiry"("assignedToId", "status", "receivedAt", "id");

-- CreateIndex
CREATE INDEX "Inquiry_source_receivedAt_id_idx" ON "Inquiry"("source", "receivedAt", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Inquiry_id_customerId_key" ON "Inquiry"("id", "customerId");

-- CreateIndex
CREATE INDEX "Supplier_lifecycle_category_updatedAt_id_idx" ON "Supplier"("lifecycle", "category", "updatedAt", "id");

-- CreateIndex
CREATE INDEX "Supplier_destinationId_idx" ON "Supplier"("destinationId");

-- AddForeignKey
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Destination"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryDestination" ADD CONSTRAINT "InquiryDestination_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryDestination" ADD CONSTRAINT "InquiryDestination_destinationId_fkey" FOREIGN KEY ("destinationId") REFERENCES "Destination"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryExperience" ADD CONSTRAINT "InquiryExperience_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryExperience" ADD CONSTRAINT "InquiryExperience_experienceId_fkey" FOREIGN KEY ("experienceId") REFERENCES "Experience"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryStatusHistory" ADD CONSTRAINT "InquiryStatusHistory_inquiryId_fkey" FOREIGN KEY ("inquiryId") REFERENCES "Inquiry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InquiryStatusHistory" ADD CONSTRAINT "InquiryStatusHistory_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCommunication" ADD CONSTRAINT "CustomerCommunication_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCommunication" ADD CONSTRAINT "CustomerCommunication_inquiryId_customerId_fkey" FOREIGN KEY ("inquiryId", "customerId") REFERENCES "Inquiry"("id", "customerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCommunication" ADD CONSTRAINT "CustomerCommunication_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCommunication" ADD CONSTRAINT "CustomerCommunication_correctionOfId_customerId_fkey" FOREIGN KEY ("correctionOfId", "customerId") REFERENCES "CustomerCommunication"("id", "customerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_inquiryId_customerId_fkey" FOREIGN KEY ("inquiryId", "customerId") REFERENCES "Inquiry"("id", "customerId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierContact" ADD CONSTRAINT "SupplierContact_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierService" ADD CONSTRAINT "SupplierService_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierRate" ADD CONSTRAINT "SupplierRate_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierRate" ADD CONSTRAINT "SupplierRate_serviceId_supplierId_fkey" FOREIGN KEY ("serviceId", "supplierId") REFERENCES "SupplierService"("id", "supplierId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierRate" ADD CONSTRAINT "SupplierRate_previousRateId_supplierId_fkey" FOREIGN KEY ("previousRateId", "supplierId") REFERENCES "SupplierRate"("id", "supplierId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierAvailability" ADD CONSTRAINT "SupplierAvailability_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierAvailability" ADD CONSTRAINT "SupplierAvailability_serviceId_supplierId_fkey" FOREIGN KEY ("serviceId", "supplierId") REFERENCES "SupplierService"("id", "supplierId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierAvailability" ADD CONSTRAINT "SupplierAvailability_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierVerification" ADD CONSTRAINT "SupplierVerification_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierVerification" ADD CONSTRAINT "SupplierVerification_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierEvaluation" ADD CONSTRAINT "SupplierEvaluation_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierEvaluation" ADD CONSTRAINT "SupplierEvaluation_evaluatorId_fkey" FOREIGN KEY ("evaluatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Preserve the original flag and initialize the new lifecycle for legacy inactive suppliers.
UPDATE "Supplier" SET "lifecycle" = 'INACTIVE' WHERE NOT "active";

-- PostgreSQL checks that Prisma cannot represent.
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_contact_available"
  CHECK (NULLIF(BTRIM("email"), '') IS NOT NULL OR NULLIF(BTRIM("phone"), '') IS NOT NULL) NOT VALID;
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_phase05_travel_bounds"
  CHECK (("arrivalDate" IS NULL OR "departureDate" IS NULL OR "arrivalDate" <= "departureDate")
    AND ("adults" IS NULL OR "adults" >= 1) AND ("children" IS NULL OR "children" >= 0));
ALTER TABLE "Inquiry" ADD CONSTRAINT "Inquiry_phase05_budget_bounds"
  CHECK (("budgetMin" IS NULL OR "budgetMin" >= 0) AND ("budgetMax" IS NULL OR "budgetMax" >= 0)
    AND ("budgetMin" IS NULL OR "budgetMax" IS NULL OR "budgetMin" <= "budgetMax")
    AND (("budgetMin" IS NULL AND "budgetMax" IS NULL) OR ("currency" IS NOT NULL AND "currency" IN ('LKR','USD','GBP','EUR'))));
ALTER TABLE "InquiryStatusHistory" ADD CONSTRAINT "InquiryStatusHistory_status_changed"
  CHECK ("fromStatus" <> "toStatus");
ALTER TABLE "FollowUpTask" ADD CONSTRAINT "FollowUpTask_completion_consistent"
  CHECK (("status" = 'COMPLETED' AND "completedAt" IS NOT NULL AND "completedById" IS NOT NULL)
    OR ("status" <> 'COMPLETED' AND "completedAt" IS NULL AND "completedById" IS NULL));
CREATE UNIQUE INDEX "SupplierContact_one_active_primary"
  ON "SupplierContact" ("supplierId") WHERE "primary" AND "active";
ALTER TABLE "SupplierService" ADD CONSTRAINT "SupplierService_bounds"
  CHECK ("capacity" > 0 AND "occupancy" > 0 AND "minimumAge" >= 0 AND "luggageCapacity" >= 0
    AND "durationMinutes" > 0 AND "noticeHours" >= 0);
ALTER TABLE "SupplierRate" ADD CONSTRAINT "SupplierRate_bounds"
  CHECK ("currency" IN ('LKR','USD','GBP','EUR') AND "amount" >= 0
    AND "validUntil" >= "validFrom" AND "minimumQuantity" > 0 AND "occupancy" > 0
    AND "depositPercent" BETWEEN 0 AND 100 AND "previousRateId" <> "id"
    AND ("lifecycle" <> 'ACTIVE' OR "confirmedAt" IS NOT NULL));
ALTER TABLE "SupplierAvailability" ADD CONSTRAINT "SupplierAvailability_bounds"
  CHECK ("endDate" >= "startDate" AND "quantity" >= 0);
ALTER TABLE "SupplierVerification" ADD CONSTRAINT "SupplierVerification_rejection_reason"
  CHECK ("decision" <> 'REJECTED' OR NULLIF(BTRIM("reason"), '') IS NOT NULL);
ALTER TABLE "SupplierEvaluation" ADD CONSTRAINT "SupplierEvaluation_score_bounds"
  CHECK ("safetyLegal" BETWEEN 0 AND 5 AND "quality" BETWEEN 0 AND 5 AND "price" BETWEEN 0 AND 5
    AND "reliability" BETWEEN 0 AND 5 AND "communication" BETWEEN 0 AND 5);

COMMIT;
