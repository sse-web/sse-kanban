import { PrismaClient } from "@prisma/client";

const globalForPisma = global as unknown as {
  db: PrismaClient;
};

export const db =
  globalForPisma.db ||
  new PrismaClient({
    log: ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPisma.db = db;
}
