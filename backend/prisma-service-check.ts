process.loadEnvFile('./.env');

async function main() {
  const { PrismaService } = await import('./src/prisma.service');

  const prisma = new PrismaService();

  try {
    await prisma.$connect();
    console.log('PrismaService connection: SUCCESS');

    const result = await prisma.$queryRaw`SELECT 1 AS ok`;
    console.log('Database query: SUCCESS', result);
  } catch (error) {
    console.log('PrismaService connection: FAILED');
    console.log('Error:', error.code || error.name);
    console.log('Message:', error.message.split('\n')[0]);
  } finally {
    await prisma.$disconnect();
  }
}

main();
