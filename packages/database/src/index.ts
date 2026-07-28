import { PrismaClient } from '@prisma/client';

/**
 * Cliente Prisma compartido. En desarrollo se guarda en globalThis para que
 * el hot-reload de Next.js/Nest no abra una conexión nueva en cada recarga.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['query', 'warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export * from '@prisma/client';
