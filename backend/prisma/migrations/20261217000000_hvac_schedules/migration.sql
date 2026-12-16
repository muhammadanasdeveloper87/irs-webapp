-- Persist HVAC recurring schedules while preserving the existing screen workflow.
CREATE TYPE "HvacScheduleFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'ANNUAL');
CREATE TYPE "HvacScheduleStatus" AS ENUM ('ACTIVE', 'STOPPED');

CREATE TABLE "HvacSchedule" (
    "id" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "frequency" "HvacScheduleFrequency" NOT NULL,
    "nextVisit" DATE NOT NULL,
    "endDate" DATE,
    "status" "HvacScheduleStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "HvacSchedule_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HvacSchedule_unitId_idx" ON "HvacSchedule"("unitId");
CREATE INDEX "HvacSchedule_status_idx" ON "HvacSchedule"("status");
CREATE INDEX "HvacSchedule_nextVisit_idx" ON "HvacSchedule"("nextVisit");

ALTER TABLE "HvacSchedule"
  ADD CONSTRAINT "HvacSchedule_unitId_fkey"
  FOREIGN KEY ("unitId") REFERENCES "HvacUnit"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
