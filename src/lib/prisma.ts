import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@prisma/client";

// Prisma 7: PrismaClient bir driver adapter ile oluşturulur.
// Neon (PostgreSQL) için resmi `@prisma/adapter-neon` kullanılır; WebSocket
// tabanlı olduğu için `prisma.$transaction` (ödünç alma / iade / token rotation)
// desteklenir.
function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL ortam değişkeni tanımlı değil.");
  }

  const adapter = new PrismaNeon({ connectionString });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

// Geliştirme ortamında hot-reload sırasında birden fazla PrismaClient
// örneği oluşmasını engellemek için global singleton kullanılır.
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export default prisma;
