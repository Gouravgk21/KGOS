import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

function runtimeDatabaseUrl() {
  const configured = process.env.DATABASE_URL;
  if (!configured) return undefined;

  try {
    const url = new URL(configured);
    const directSupabaseHost = url.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/);
    if (directSupabaseHost) {
      const projectRef = directSupabaseHost[1];
      url.username = `postgres.${projectRef}`;
      url.hostname = 'aws-0-ap-northeast-1.pooler.supabase.com';
      url.port = '5432';
      url.searchParams.set('sslmode', 'require');
    }
    url.searchParams.set('connection_limit', '3');
    url.searchParams.set('pool_timeout', '20');
    return url.toString();
  } catch {
    return configured;
  }
}

const databaseUrl = runtimeDatabaseUrl();

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    ...(databaseUrl ? { datasources: { db: { url: databaseUrl } } } : {}),
    log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
