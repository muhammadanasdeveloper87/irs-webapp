-- Additive fields needed by the existing Team screen and secure invitation flow.
ALTER TABLE "User"
  ADD COLUMN "email" TEXT,
  ADD COLUMN "skills" TEXT DEFAULT 'Roofing',
  ADD COLUMN "availabilityStatus" TEXT NOT NULL DEFAULT 'On duty';

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

CREATE TABLE "TeamInvitation" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "role" "Role" NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "acceptedAt" TIMESTAMP(3),
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TeamInvitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TeamInvitation_tokenHash_key" ON "TeamInvitation"("tokenHash");
CREATE INDEX "TeamInvitation_email_idx" ON "TeamInvitation"("email");
CREATE INDEX "TeamInvitation_expiresAt_idx" ON "TeamInvitation"("expiresAt");
