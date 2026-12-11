import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  db?: PrismaClient;
};

export const db =
  globalForPrisma.db ??
  (globalForPrisma.db = new PrismaClient({
    log: ["error"],
  }));
