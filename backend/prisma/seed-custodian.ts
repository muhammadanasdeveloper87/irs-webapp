import 'reflect-metadata';
import { BuildingType, PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/auth/auth.crypto';

function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Set ${name} in backend/.env before running db:seed-custodian.`);
  }
  return value;
}

async function main(): Promise<void> {
  // Load backend/.env when the seed is run directly through tsx.
  try {
    process.loadEnvFile('.env');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const name = requiredEnv('BOOTSTRAP_CUSTODIAN_NAME');
  const username = requiredEnv('BOOTSTRAP_CUSTODIAN_USERNAME');
  const password = requiredEnv('BOOTSTRAP_CUSTODIAN_PASSWORD');
  const clientName = requiredEnv('BOOTSTRAP_CUSTODIAN_CLIENT_NAME');
  const phone = process.env.BOOTSTRAP_CUSTODIAN_PHONE?.trim() || null;

  if (name.length > 160) throw new Error('BOOTSTRAP_CUSTODIAN_NAME must be 160 characters or fewer.');
  if (username.length > 120) throw new Error('BOOTSTRAP_CUSTODIAN_USERNAME must be 120 characters or fewer.');
  if (clientName.length > 160) throw new Error('BOOTSTRAP_CUSTODIAN_CLIENT_NAME must be 160 characters or fewer.');
  if (password.length < 12 || password.length > 128) {
    throw new Error('BOOTSTRAP_CUSTODIAN_PASSWORD must be between 12 and 128 characters.');
  }
  if (phone && phone.length > 40) throw new Error('BOOTSTRAP_CUSTODIAN_PHONE must be 40 characters or fewer.');

  const nameParts = name.split(/\s+/).filter(Boolean);
  if (nameParts.length === 0) throw new Error('BOOTSTRAP_CUSTODIAN_NAME is required.');
  const firstName = nameParts[0];
  const lastName = nameParts.slice(1).join(' ') || null;

  const prisma = new PrismaClient();
  try {
    const client = await prisma.client.findFirst({
      where: {
        name: { equals: clientName, mode: 'insensitive' },
        archivedAt: null,
      },
      select: { id: true, name: true },
    });

    if (!client) {
      throw new Error(`No active Client named "${clientName}" was found. Check BOOTSTRAP_CUSTODIAN_CLIENT_NAME in backend/.env.`);
    }

    const eligibleBuildings = await prisma.building.count({
      where: {
        clientId: client.id,
        archivedAt: null,
        type: { in: [BuildingType.ROOFING, BuildingType.BOTH] },
        roofSections: { some: { archivedAt: null } },
      },
    });

    if (eligibleBuildings < 1) {
      throw new Error(
        `Client "${client.name}" needs at least one active Roofing/Both building with an active roof section before a Custodian test login can be created.`,
      );
    }

    const custodians = await prisma.user.findMany({
      where: { role: Role.CUSTODIAN },
      select: { id: true, username: true, clientId: true, disabledAt: true },
    });

    // This test helper is intentionally restricted to exactly one Custodian user.
    // Re-running with the same active account is safe and does not reset its password.
    if (custodians.length > 0) {
      const sameAccount = custodians.find(
        (user) => user.username.toLowerCase() === username.toLowerCase(),
      );

      if (custodians.length === 1 && sameAccount?.clientId === client.id && !sameAccount.disabledAt) {
        console.log(`The single Custodian account is already active for ${client.name}: ${username}. No new user was created.`);
        return;
      }

      throw new Error('A Custodian account already exists. This one-time test helper is limited to exactly one Custodian user; no account was changed.');
    }

    // Check usernames case-insensitively because login lookup is case-insensitive.
    // The email column is deliberately left NULL: Custodian portal credentials are username + password.
    const usernameConflict = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true, role: true },
    });
    if (usernameConflict) {
      throw new Error(`The username "${username}" is already used by another account (${usernameConflict.role}). Choose a different username.`);
    }

    const passwordHash = await hashPassword(password);
    await prisma.user.create({
      data: {
        username,
        email: null,
        passwordHash,
        role: Role.CUSTODIAN,
        name,
        firstName,
        lastName,
        phone,
        clientId: client.id,
        skills: 'Roofing',
        availabilityStatus: 'On duty',
      },
      select: { id: true },
    });

    console.log(`Created the single Custodian account: ${username}`);
    console.log(`Linked active Client: ${client.name}`);
    console.log(`Eligible active Roofing/Both buildings with active roof sections: ${eligibleBuildings}`);
    console.log('Role: CUSTODIAN');
    console.log('Email: not required (stored as NULL).');
    console.log('Password was securely hashed and was not displayed.');
  } finally {
    await prisma.$disconnect();
  }
}

void main().catch((error) => {
  console.error('Custodian seed failed:', error instanceof Error ? error.message : 'Unknown error');
  process.exitCode = 1;
});
