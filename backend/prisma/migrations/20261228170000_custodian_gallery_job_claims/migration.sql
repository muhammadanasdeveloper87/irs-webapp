-- Separate building-gallery photos from the existing labelled roof diagram.
ALTER TYPE "JobStatus" ADD VALUE IF NOT EXISTS 'CANCELLED_BY_WORKER';

ALTER TABLE "Job" ADD COLUMN "managerId" TEXT;
CREATE INDEX "Job_managerId_idx" ON "Job"("managerId");
ALTER TABLE "Job" ADD CONSTRAINT "Job_managerId_fkey"
  FOREIGN KEY ("managerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "BuildingImage" (
  "id" TEXT NOT NULL,
  "buildingId" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "size" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BuildingImage_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BuildingImage_buildingId_fkey"
    FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "BuildingImage_buildingId_createdAt_idx" ON "BuildingImage"("buildingId", "createdAt");

-- Preserve audit history, then retain the most recently assigned Technician on each legacy multi-assignee job.
WITH ranked AS (
  SELECT ja."jobId", ja."userId",
    ROW_NUMBER() OVER (PARTITION BY ja."jobId" ORDER BY ja."assignedAt" DESC, ja."userId" ASC) AS rn,
    FIRST_VALUE(ja."userId") OVER (PARTITION BY ja."jobId" ORDER BY ja."assignedAt" DESC, ja."userId" ASC) AS kept_user_id
  FROM "JobAssignment" ja
)
INSERT INTO "JobDiary" ("id", "jobId", "author", "text", "color", "eventType", "metadata", "createdAt")
SELECT md5(random()::text || clock_timestamp()::text || r."jobId" || r."userId"),
  r."jobId", 'System',
  format('Migration retained %s as the Technician for %s and removed this additional assignment.', kept."name", j."reference"),
  'amber', 'ASSIGNMENT_CHANGED',
  jsonb_build_object('reason', 'SINGLE_TECHNICIAN_MIGRATION', 'removedUserId', r."userId", 'removedUserName', removed."name", 'keptUserId', r.kept_user_id, 'keptUserName', kept."name"),
  CURRENT_TIMESTAMP
FROM ranked r
JOIN "Job" j ON j."id" = r."jobId"
JOIN "User" removed ON removed."id" = r."userId"
JOIN "User" kept ON kept."id" = r.kept_user_id
WHERE r.rn > 1;

WITH ranked AS (
  SELECT ja."jobId", ja."userId",
    ROW_NUMBER() OVER (PARTITION BY ja."jobId" ORDER BY ja."assignedAt" DESC, ja."userId" ASC) AS rn
  FROM "JobAssignment" ja
)
DELETE FROM "JobAssignment" ja
USING ranked r
WHERE ja."jobId" = r."jobId" AND ja."userId" = r."userId" AND r.rn > 1;

UPDATE "Job" SET "isAllTeam" = FALSE
WHERE EXISTS (SELECT 1 FROM "JobAssignment" ja WHERE ja."jobId" = "Job"."id");
CREATE UNIQUE INDEX "JobAssignment_jobId_key" ON "JobAssignment"("jobId");

-- Prevent more than one active/linked custodian identity per Client.
CREATE UNIQUE INDEX "User_one_custodian_per_client_key"
  ON "User"("clientId") WHERE "role" = 'CUSTODIAN' AND "clientId" IS NOT NULL;

-- Preserve legacy multi-assignee rows. New application writes enforce one technician per job.
