-- Additive Jobs management schema. Existing tables and records are preserved.
CREATE TYPE "JobType" AS ENUM ('LEAK', 'ROOFING_PM', 'HVAC_PM', 'CUSTOM');
CREATE TYPE "JobStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'NEEDS_APPROVAL', 'COMPLETED');
CREATE TYPE "JobPhotoCategory" AS ENUM ('REPORT', 'WORK');

CREATE TABLE "JobSequence" (
  "type" "JobType" NOT NULL,
  "nextNumber" INTEGER NOT NULL DEFAULT 1,
  CONSTRAINT "JobSequence_pkey" PRIMARY KEY ("type")
);

CREATE TABLE "Job" (
  "id" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "type" "JobType" NOT NULL,
  "projectName" TEXT NOT NULL,
  "buildingId" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "status" "JobStatus" NOT NULL DEFAULT 'NEW',
  "reporterName" TEXT NOT NULL,
  "reporterRole" TEXT NOT NULL,
  "reporterInitials" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "workNote" TEXT NOT NULL DEFAULT '',
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobAssignment" (
  "jobId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "assignedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobAssignment_pkey" PRIMARY KEY ("jobId", "userId")
);

CREATE TABLE "JobDiary" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "author" TEXT NOT NULL,
  "text" TEXT NOT NULL,
  "color" TEXT NOT NULL DEFAULT 'slate',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobDiary_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "JobPhoto" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "filename" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "category" "JobPhotoCategory" NOT NULL DEFAULT 'REPORT',
  "size" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "JobPhoto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Job_reference_key" ON "Job"("reference");
CREATE INDEX "Job_type_idx" ON "Job"("type");
CREATE INDEX "Job_status_idx" ON "Job"("status");
CREATE INDEX "Job_buildingId_idx" ON "Job"("buildingId");
CREATE INDEX "Job_clientId_idx" ON "Job"("clientId");
CREATE INDEX "Job_archivedAt_idx" ON "Job"("archivedAt");
CREATE INDEX "Job_createdAt_idx" ON "Job"("createdAt");
CREATE INDEX "JobAssignment_userId_idx" ON "JobAssignment"("userId");
CREATE INDEX "JobDiary_jobId_createdAt_idx" ON "JobDiary"("jobId", "createdAt");
CREATE INDEX "JobPhoto_jobId_createdAt_idx" ON "JobPhoto"("jobId", "createdAt");

ALTER TABLE "Job" ADD CONSTRAINT "Job_buildingId_fkey"
  FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Job" ADD CONSTRAINT "Job_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobAssignment" ADD CONSTRAINT "JobAssignment_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobAssignment" ADD CONSTRAINT "JobAssignment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "JobDiary" ADD CONSTRAINT "JobDiary_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobPhoto" ADD CONSTRAINT "JobPhoto_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
