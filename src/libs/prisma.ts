import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

/**
 * The one Prisma client the app shares.
 *
 * - Password hashes are left out of every query; ask for them explicitly with
 *   `omit: { memberPassword: false }` (only login and password change do).
 * - Each row also carries `_id`, a copy of `id`. The frontend and the admin
 *   views were written against MongoDB and read `_id`, so the API keeps it.
 */
/** One connection pool for Prisma and the admin session store. */
export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const adapter = new PrismaPg(pool);

const base = new PrismaClient({
  adapter,
  omit: { member: { memberPassword: true, seedTag: true }, laptop: { seedTag: true } },
});

const withMongoId = { _id: { needs: { id: true }, compute: (row: { id: string }) => row.id } };

export const prisma = base.$extends({
  name: "mongo-compatible-id",
  result: {
    member: withMongoId,
    laptop: withMongoId,
    order: withMongoId,
    orderItem: withMongoId,
    review: withMongoId,
    wishlist: withMongoId,
    view: withMongoId,
    inquiry: withMongoId,
  },
});

export type Db = typeof prisma;
export { Prisma };

/** Ids are 24 hex characters (the same format as the MongoDB ObjectIds they replace). */
export const isId = (value: unknown): value is string => typeof value === "string" && /^[a-f\d]{24}$/i.test(value);

/** True for a Postgres unique-constraint violation (Prisma error P2002). */
export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

/** Case-insensitive "contains", the Prisma version of the old escaped `$regex` searches. */
export const contains = (text: string) => ({ contains: text, mode: "insensitive" as const });
