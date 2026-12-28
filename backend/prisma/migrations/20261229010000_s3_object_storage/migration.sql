-- Add S3 object keys while retaining nullable BYTEA columns for a safe,
-- repeatable transfer of previously uploaded content into the private bucket.
ALTER TABLE "BuildingImage" ADD COLUMN "storageKey" TEXT;
ALTER TABLE "BuildingImage" ALTER COLUMN "data" DROP NOT NULL;
CREATE UNIQUE INDEX "BuildingImage_storageKey_key" ON "BuildingImage"("storageKey");

ALTER TABLE "BuildingRoofDiagram" ADD COLUMN "storageKey" TEXT;
ALTER TABLE "BuildingRoofDiagram" ALTER COLUMN "data" DROP NOT NULL;
CREATE UNIQUE INDEX "BuildingRoofDiagram_storageKey_key" ON "BuildingRoofDiagram"("storageKey");

ALTER TABLE "BuildingRoofDiagramVersion" ADD COLUMN "storageKey" TEXT;
ALTER TABLE "BuildingRoofDiagramVersion" ALTER COLUMN "data" DROP NOT NULL;
CREATE UNIQUE INDEX "BuildingRoofDiagramVersion_storageKey_key" ON "BuildingRoofDiagramVersion"("storageKey");

ALTER TABLE "JobPhoto" ADD COLUMN "storageKey" TEXT;
ALTER TABLE "JobPhoto" ALTER COLUMN "data" DROP NOT NULL;
CREATE UNIQUE INDEX "JobPhoto_storageKey_key" ON "JobPhoto"("storageKey");

ALTER TABLE "JobAttachment" ADD COLUMN "storageKey" TEXT;
ALTER TABLE "JobAttachment" ALTER COLUMN "data" DROP NOT NULL;
CREATE UNIQUE INDEX "JobAttachment_storageKey_key" ON "JobAttachment"("storageKey");
