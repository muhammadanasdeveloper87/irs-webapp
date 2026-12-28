import { basename, resolve } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { S3StorageService } from '../src/storage/s3-storage.service';

try {
  process.loadEnvFile(resolve(__dirname, '..', '.env'));
} catch (error) {
  const code = (error as NodeJS.ErrnoException).code;
  if (code !== 'ENOENT') throw error;
}

const prisma = new PrismaClient();
const storage = new S3StorageService();
const BATCH_SIZE = 25;

function safeName(value: string): string {
  return basename(value || 'legacy-file').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180) || 'legacy-file';
}

async function migrateTable(
  tableName: string,
  findBatch: () => Promise<Array<{ id: string; filename: string; mimeType: string; data: Uint8Array | null }>>,
  saveKey: (id: string, storageKey: string) => Promise<unknown>,
): Promise<number> {
  let moved = 0;
  while (true) {
    const rows = await findBatch();
    if (!rows.length) break;
    for (const row of rows) {
      if (row.data === null) throw new Error(`${tableName} ${row.id} has no legacy bytes despite being selected for migration.`);
      const storageKey = `legacy/${tableName}/${row.id}/${safeName(row.filename)}`;
      await storage.putObject(storageKey, Buffer.from(row.data), row.mimeType);
      await saveKey(row.id, storageKey);
      moved += 1;
      process.stdout.write(`Migrated ${tableName} ${row.id}\n`);
    }
  }
  return moved;
}

async function main(): Promise<void> {
  const results: Record<string, number> = {};
  results.BuildingImage = await migrateTable(
    'BuildingImage',
    () => prisma.buildingImage.findMany({ where: { storageKey: null, data: { not: null } }, orderBy: { id: 'asc' }, take: BATCH_SIZE, select: { id: true, filename: true, mimeType: true, data: true } }),
    (id, storageKey) => prisma.buildingImage.update({ where: { id }, data: { storageKey, data: null } }),
  );
  results.BuildingRoofDiagram = await migrateTable(
    'BuildingRoofDiagram',
    () => prisma.buildingRoofDiagram.findMany({ where: { storageKey: null, data: { not: null } }, orderBy: { id: 'asc' }, take: BATCH_SIZE, select: { id: true, filename: true, mimeType: true, data: true } }),
    (id, storageKey) => prisma.buildingRoofDiagram.update({ where: { id }, data: { storageKey, data: null } }),
  );
  results.BuildingRoofDiagramVersion = await migrateTable(
    'BuildingRoofDiagramVersion',
    () => prisma.buildingRoofDiagramVersion.findMany({ where: { storageKey: null, data: { not: null } }, orderBy: { id: 'asc' }, take: BATCH_SIZE, select: { id: true, filename: true, mimeType: true, data: true } }),
    (id, storageKey) => prisma.buildingRoofDiagramVersion.update({ where: { id }, data: { storageKey, data: null } }),
  );
  results.JobPhoto = await migrateTable(
    'JobPhoto',
    () => prisma.jobPhoto.findMany({ where: { storageKey: null, data: { not: null } }, orderBy: { id: 'asc' }, take: BATCH_SIZE, select: { id: true, filename: true, mimeType: true, data: true } }),
    (id, storageKey) => prisma.jobPhoto.update({ where: { id }, data: { storageKey, data: null } }),
  );
  results.JobAttachment = await migrateTable(
    'JobAttachment',
    () => prisma.jobAttachment.findMany({ where: { storageKey: null, data: { not: null } }, orderBy: { id: 'asc' }, take: BATCH_SIZE, select: { id: true, filename: true, mimeType: true, data: true } }),
    (id, storageKey) => prisma.jobAttachment.update({ where: { id }, data: { storageKey, data: null } }),
  );

  console.log('Legacy file migration complete:', results);
  console.log('Legacy BYTEA columns are retained as nullable rollback fields.');
}

main()
  .catch((error) => {
    console.error('Legacy S3 migration failed. Fix the error and run it again; completed rows are skipped.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
