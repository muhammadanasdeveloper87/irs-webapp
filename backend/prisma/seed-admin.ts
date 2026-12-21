import 'reflect-metadata';
import { PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/auth/auth.crypto';

async function main(): Promise<void> {
  // Load .env explicitly when the seed is invoked directly through tsx.
  try { process.loadEnvFile('.env'); } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const username = process.env.BOOTSTRAP_ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || 'IRS Administrator';
  const nameParts = name.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || 'IRS';
  const lastName = nameParts.slice(1).join(' ') || null;
  const phone = process.env.BOOTSTRAP_ADMIN_PHONE?.trim() || null;
  if (!username || !password || password.length < 12) {
    throw new Error('Set BOOTSTRAP_ADMIN_USERNAME and BOOTSTRAP_ADMIN_PASSWORD (at least 12 characters) in backend/.env before running db:seed-admin.');
  }

  const prisma = new PrismaClient();
  try {
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.upsert({
      where: { username },
      create: { username, passwordHash, name, firstName, lastName, phone, role: Role.ADMIN },
      update: { name, firstName, lastName, ...(phone ? { phone } : {}) },
      select: { id: true, username: true, name: true, role: true },
    });
    console.log(`Bootstrap admin ready: ${user.username} (${user.role}). Password is not displayed.`);
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  console.error('Admin seed failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
});
