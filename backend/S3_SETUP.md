# Private AWS S3 storage setup

The IRS backend stores uploaded files in a **private S3 bucket**. PostgreSQL stores file metadata and the S3 object key; it does not store new file bytes. All downloads continue through authenticated API routes, so the existing Admin/Manager/Client/Custodian/Technician access checks remain in force. The bucket is not public, and the browser does not connect to S3 directly (no S3 CORS rule is required).

## 1. Create the S3 bucket

1. In the AWS Console, open **S3 → Buckets → Create bucket**.
2. Choose a region and keep its code for `AWS_REGION`. `ap-south-1` (Mumbai) is a sensible nearby choice, but use the same region for the bucket and backend setting.
3. Enter a globally unique bucket name, for example `irs-portal-uploads-<random-suffix>` (lowercase letters, numbers and hyphens).
4. Keep **Block all public access** enabled (all four options). AWS recommends enabling this protection to prevent public policies or ACLs from granting access.
5. Keep **Object Ownership: Bucket owner enforced** (ACLs disabled).
6. Keep default encryption enabled with **SSE-S3**. The backend also requests AES256 server-side encryption for each new object.
7. Create the bucket. Do not add a public-read bucket policy or public ACL.

## 2. Create a restricted IAM identity

Do not create access keys for the AWS root account. For local development, create a dedicated IAM user/access key (programmatic access only) or use an approved short-lived credential profile. Attach a policy scoped to this one bucket, replacing `YOUR_BUCKET_NAME`:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "IRSObjectAccess",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::YOUR_BUCKET_NAME/*"
    }
  ]
}
```

This app does not need `s3:ListBucket`, public access, or ACL permissions for its normal upload/download/delete flows. For an AWS-hosted backend, prefer an attached IAM role instead of long-lived access keys.

## 3. Configure `backend/.env`

Copy the placeholders from `backend/.env.example` into your local `backend/.env`, then fill in the actual bucket, region and IAM credentials. Never commit or share `.env` or access keys.

```env
AWS_REGION=ap-south-1
AWS_S3_BUCKET=YOUR_BUCKET_NAME
AWS_ACCESS_KEY_ID=YOUR_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY=YOUR_SECRET_ACCESS_KEY
# AWS_SESSION_TOKEN=...  # only when AWS issued temporary credentials
```

The AWS SDK uses its standard credential provider chain. The backend reads these environment variables at startup; the legacy-file migration script also loads `backend/.env`.

## 4. Install, migrate the schema, and transfer old files

From the `backend` folder run these commands in order:

```bash
npm install
npm run db:deploy
npm run db:generate
npm run build
npm run storage:migrate-legacy
```

- `db:deploy` adds nullable `storageKey` columns and makes the former PostgreSQL `BYTEA` columns nullable.
- New building photos, roof diagrams, Custodian report photos, job photos and job attachments are uploaded to S3 first, then their metadata and S3 key are saved in PostgreSQL.
- `storage:migrate-legacy` transfers existing `BYTEA` rows to S3. It is safe to re-run: migrated rows have a `storageKey` and their old `data` is set to `NULL`, so completed rows are skipped.
- The old `BYTEA` columns remain nullable as a temporary rollback bridge. Do not drop them until the S3 migration has been verified and you have a database backup.

After migration, verify that no rows still need transfer:

```sql
SELECT 'BuildingImage' AS table_name, COUNT(*) AS pending FROM "BuildingImage" WHERE "storageKey" IS NULL AND "data" IS NOT NULL
UNION ALL SELECT 'BuildingRoofDiagram', COUNT(*) FROM "BuildingRoofDiagram" WHERE "storageKey" IS NULL AND "data" IS NOT NULL
UNION ALL SELECT 'BuildingRoofDiagramVersion', COUNT(*) FROM "BuildingRoofDiagramVersion" WHERE "storageKey" IS NULL AND "data" IS NOT NULL
UNION ALL SELECT 'JobPhoto', COUNT(*) FROM "JobPhoto" WHERE "storageKey" IS NULL AND "data" IS NOT NULL
UNION ALL SELECT 'JobAttachment', COUNT(*) FROM "JobAttachment" WHERE "storageKey" IS NULL AND "data" IS NOT NULL;
```

All `pending` counts should be zero after a successful transfer. Keep a database backup before running the migration and file-transfer script.
