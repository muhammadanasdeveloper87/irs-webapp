CREATE TABLE "ClientPortalInvitation" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientPortalInvitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClientPortalInvitation_tokenHash_key" ON "ClientPortalInvitation"("tokenHash");
CREATE INDEX "ClientPortalInvitation_clientId_idx" ON "ClientPortalInvitation"("clientId");
CREATE INDEX "ClientPortalInvitation_email_idx" ON "ClientPortalInvitation"("email");
CREATE INDEX "ClientPortalInvitation_expiresAt_idx" ON "ClientPortalInvitation"("expiresAt");

ALTER TABLE "ClientPortalInvitation"
ADD CONSTRAINT "ClientPortalInvitation_clientId_fkey"
FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Client" ALTER COLUMN "portalStatus" SET DEFAULT 'INVITED';

-- Existing active clients with an email are eligible for a portal invitation.
-- No email is sent automatically by this data update; an admin can resend from Edit.
UPDATE "Client"
SET "portalStatus" = 'INVITED'
WHERE "portalStatus" = 'NOT_SETUP'
  AND "email" IS NOT NULL
  AND "archivedAt" IS NULL;
