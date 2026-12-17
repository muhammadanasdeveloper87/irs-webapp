-- Additive approval decision history. Existing jobs and records are preserved.
CREATE TYPE "ApprovalDecision" AS ENUM ('APPROVED', 'COMPLETED', 'DECLINED');

CREATE TABLE "JobApproval" (
  "id" TEXT NOT NULL,
  "jobId" TEXT NOT NULL,
  "decision" "ApprovalDecision" NOT NULL,
  "note" TEXT,
  "decidedById" TEXT NOT NULL,
  "decidedByName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobApproval_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "JobApproval_jobId_createdAt_idx" ON "JobApproval"("jobId", "createdAt");
CREATE INDEX "JobApproval_decision_createdAt_idx" ON "JobApproval"("decision", "createdAt");
CREATE INDEX "JobApproval_decidedById_idx" ON "JobApproval"("decidedById");

ALTER TABLE "JobApproval" ADD CONSTRAINT "JobApproval_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JobApproval" ADD CONSTRAINT "JobApproval_decidedById_fkey"
  FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
