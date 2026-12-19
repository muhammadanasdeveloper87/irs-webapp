-- Store structured staff contact details so Admin-created leak reports can
-- use the authenticated Admin's profile without asking for duplicate input.
ALTER TABLE "User"
  ADD COLUMN "firstName" TEXT,
  ADD COLUMN "lastName" TEXT,
  ADD COLUMN "phone" TEXT;

-- Best-effort backfill from existing display names. Admins should review
-- their First name, Last name, Phone and Email in Team > profile after deploy.
UPDATE "User"
SET
  "firstName" = NULLIF(split_part(trim("name"), ' ', 1), ''),
  "lastName" = NULLIF(trim(regexp_replace(trim("name"), '^[^ ]+[ ]*', '')), '')
WHERE trim("name") <> '';
