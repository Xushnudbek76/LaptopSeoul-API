/**
 * Jest global setup: gives the tests their own empty PostgreSQL database.
 *
 * - With TEST_DATABASE_URL set (for example in CI), that database is used.
 *   It is migrated and every test file empties its tables, so never point it
 *   at a database whose data you need.
 * - Otherwise a throwaway PostgreSQL server is started from the
 *   `embedded-postgres` package in a temporary folder, and stopped afterwards.
 */
import { execSync } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import EmbeddedPostgres from "embedded-postgres";

const PORT = Number(process.env.TEST_PG_PORT ?? 54329);

export default async function globalSetup() {
  let url = process.env.TEST_DATABASE_URL;

  if (!url) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "x-laptop-test-pg-"));
    const pg = new EmbeddedPostgres({
      databaseDir: dir,
      user: "postgres",
      password: "postgres",
      port: PORT,
      persistent: false,
      onLog: () => {},
    });
    await pg.initialise();
    await pg.start();
    await pg.createDatabase("x_laptop_test");
    (globalThis as Record<string, unknown>).__TEST_PG__ = pg;
    url = `postgresql://postgres:postgres@localhost:${PORT}/x_laptop_test`;
  }

  execSync("npx prisma migrate deploy", {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "ignore",
  });

  // Test workers start after this and inherit it.
  process.env.DATABASE_URL = url;
  process.env.SESSION_SECRET = process.env.SESSION_SECRET || "test-session-secret";
  process.env.SECRET_TOKEN = process.env.SECRET_TOKEN || "test-secret-token";
}
