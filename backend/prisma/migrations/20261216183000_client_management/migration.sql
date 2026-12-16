-- Fields used by the Admin Client Management screen.
CREATE TYPE "ClientServices" AS ENUM ('ROOFING', 'HVAC', 'BOTH');
CREATE TYPE "ClientPortalStatus" AS ENUM ('ACTIVE', 'INVITED', 'NOT_SETUP');

ALTER TABLE "Client"
  ADD COLUMN "services" "ClientServices" NOT NULL DEFAULT 'ROOFING',
  ADD COLUMN "portalStatus" "ClientPortalStatus" NOT NULL DEFAULT 'NOT_SETUP';
