CREATE TABLE "BuildingRoofDiagram" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BuildingRoofDiagram_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BuildingRoofDiagramVersion" (
    "id" TEXT NOT NULL,
    "buildingId" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BYTEA NOT NULL,
    "replacedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BuildingRoofDiagramVersion_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BuildingRoofDiagram_buildingId_key" ON "BuildingRoofDiagram"("buildingId");
CREATE INDEX "BuildingRoofDiagramVersion_buildingId_replacedAt_idx" ON "BuildingRoofDiagramVersion"("buildingId", "replacedAt");

ALTER TABLE "BuildingRoofDiagram"
ADD CONSTRAINT "BuildingRoofDiagram_buildingId_fkey"
FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BuildingRoofDiagramVersion"
ADD CONSTRAINT "BuildingRoofDiagramVersion_buildingId_fkey"
FOREIGN KEY ("buildingId") REFERENCES "Building"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Job" ADD COLUMN "custodianSubmissionKey" TEXT;
CREATE UNIQUE INDEX "Job_custodianSubmissionKey_key" ON "Job"("custodianSubmissionKey");

ALTER TABLE "JobPhoto" ADD COLUMN "custodianUploadKey" TEXT;
CREATE UNIQUE INDEX "JobPhoto_custodianUploadKey_key" ON "JobPhoto"("custodianUploadKey");
