-- Phase 1: core Jobs architecture. Additive migration; existing jobs, assignments,
-- photos, approvals and diary entries are retained.

CREATE TYPE "JobSource" AS ENUM ('ADMIN', 'TEAM', 'CUSTODIAN', 'SYSTEM');

ALTER TABLE "Job"
  ALTER COLUMN "buildingId" DROP NOT NULL,
  ALTER COLUMN "clientId" DROP NOT NULL,
  ADD COLUMN "source" "JobSource" NOT NULL DEFAULT 'ADMIN',
  ADD COLUMN "isAllTeam" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "createdById" TEXT,
  ADD COLUMN "createdByName" TEXT,
  ADD COLUMN "completedAt" TIMESTAMP(3),
  ADD COLUMN "completedById" TEXT,
  ADD COLUMN "completedByName" TEXT;

-- Preserve existing explicit assignments. Jobs with no assignment rows are All Team.
UPDATE "Job" j
SET "isAllTeam" = NOT EXISTS (
  SELECT 1 FROM "JobAssignment" a WHERE a."jobId" = j."id"
);

-- Backfill the source label for records created before the source column existed.
UPDATE "Job"
SET "source" = CASE
  WHEN "reporterRole" ILIKE '%custodian%' THEN 'CUSTODIAN'::"JobSource"
  WHEN "reporterRole" ILIKE '%worker%' OR "reporterRole" ILIKE '%manager%' THEN 'TEAM'::"JobSource"
  ELSE 'ADMIN'::"JobSource"
END;

-- Continue each type's sequence after its highest existing reference.
-- Legacy CUS references are included in the CUSTOM sequence; new references use CA-.
INSERT INTO "JobSequence" ("type", "nextNumber")
SELECT "type", COALESCE(MAX(substring("reference" from '[0-9]+$')::INTEGER), 0) + 1
FROM "Job"
WHERE "reference" ~ '^[A-Za-z]+-[0-9]+$'
GROUP BY "type"
ON CONFLICT ("type") DO UPDATE
SET "nextNumber" = GREATEST("JobSequence"."nextNumber", EXCLUDED."nextNumber");

ALTER TABLE "JobDiary"
  ADD COLUMN "eventType" TEXT NOT NULL DEFAULT 'NOTE',
  ADD COLUMN "metadata" JSONB;

CREATE INDEX "Job_isAllTeam_idx" ON "Job"("isAllTeam");
CREATE INDEX "JobDiary_eventType_createdAt_idx" ON "JobDiary"("eventType", "createdAt");

CREATE TABLE "JobNote" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "authorId" TEXT,
  "author" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "editedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JobNote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "JobNote_jobId_createdAt_idx" ON "JobNote"("jobId", "createdAt");
ALTER TABLE "JobNote" ADD CONSTRAINT "JobNote_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "JobAttachment" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "category" "JobPhotoCategory" NOT NULL DEFAULT 'WORK',
  "size" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  "uploadedById" TEXT,
  "uploadedByName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobAttachment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "JobAttachment_jobId_createdAt_idx" ON "JobAttachment"("jobId", "createdAt");
ALTER TABLE "JobAttachment" ADD CONSTRAINT "JobAttachment_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "LeakReportDetails" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "roofSectionId" TEXT,
  "reporterFirstName" TEXT,
  "reporterLastName" TEXT,
  "reporterPhone" TEXT,
  "reporterEmail" TEXT,
  "severity" TEXT,
  "originalLocked" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeakReportDetails_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "LeakReportDetails_jobId_key" ON "LeakReportDetails"("jobId");
CREATE INDEX "LeakReportDetails_roofSectionId_idx" ON "LeakReportDetails"("roofSectionId");
ALTER TABLE "LeakReportDetails" ADD CONSTRAINT "LeakReportDetails_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LeakReportDetails" ADD CONSTRAINT "LeakReportDetails_roofSectionId_fkey"
  FOREIGN KEY ("roofSectionId") REFERENCES "RoofSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "RoofingPmDetails" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "roofSectionId" TEXT,
  "inspectionDate" DATE,
  "inspectorName" TEXT NOT NULL,
  "weather" TEXT,
  "roofConditions" JSONB,
  "flashingConditions" JSONB,
  "wallConditions" JSONB,
  "copingConditions" JSONB,
  "drainConditions" JSONB,
  "comments" TEXT,
  "repairsMade" TEXT,
  "repairsCount" INTEGER NOT NULL DEFAULT 0,
  "imported" BOOLEAN NOT NULL DEFAULT FALSE,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoofingPmDetails_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RoofingPmDetails_jobId_key" ON "RoofingPmDetails"("jobId");
CREATE UNIQUE INDEX "RoofingPmDetails_roofSectionId_key" ON "RoofingPmDetails"("roofSectionId");
CREATE INDEX "RoofingPmDetails_roofSectionId_inspectionDate_idx" ON "RoofingPmDetails"("roofSectionId", "inspectionDate");
ALTER TABLE "RoofingPmDetails" ADD CONSTRAINT "RoofingPmDetails_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RoofingPmDetails" ADD CONSTRAINT "RoofingPmDetails_roofSectionId_fkey"
  FOREIGN KEY ("roofSectionId") REFERENCES "RoofSection"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "HvacPmVisit" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "hvacUnitId" TEXT,
  "visitDate" DATE,
  "technicianName" TEXT,
  "furnaceTypeSnapshot" TEXT,
  "maintenancePlanSnapshot" TEXT,
  "checklist" JSONB,
  "comments" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HvacPmVisit_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "HvacPmVisit_jobId_key" ON "HvacPmVisit"("jobId");
CREATE INDEX "HvacPmVisit_hvacUnitId_visitDate_idx" ON "HvacPmVisit"("hvacUnitId", "visitDate");
ALTER TABLE "HvacPmVisit" ADD CONSTRAINT "HvacPmVisit_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "HvacPmVisit" ADD CONSTRAINT "HvacPmVisit_hvacUnitId_fkey"
  FOREIGN KEY ("hvacUnitId") REFERENCES "HvacUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "CustomAssignmentDetails" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CustomAssignmentDetails_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CustomAssignmentDetails_jobId_key" ON "CustomAssignmentDetails"("jobId");
ALTER TABLE "CustomAssignmentDetails" ADD CONSTRAINT "CustomAssignmentDetails_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
