ALTER TABLE "Session"
  ADD COLUMN "previousTokenHash" TEXT,
  ADD COLUMN "ipAddress" TEXT,
  ADD COLUMN "userAgent" TEXT,
  ADD COLUMN "lastUsedAt" TIMESTAMP(3);

CREATE INDEX "Session_expiresAt_idx" ON "Session"("expiresAt");

CREATE INDEX "Session_previousTokenHash_idx" ON "Session"("previousTokenHash");