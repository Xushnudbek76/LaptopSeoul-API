/**
 * A local PostgreSQL server for development, with nothing to install:
 *
 *   npm run db:local
 *
 * Runs PostgreSQL from the `embedded-postgres` package with its data in
 * ./.postgres (ignored by git), and creates the `x_laptop` database. Leave it
 * running in its own terminal and use, in .env:
 *
 *   DATABASE_URL=postgresql://postgres:postgres@localhost:5432/x_laptop
 *
 * Stop it with Ctrl+C. If you already run PostgreSQL yourself (Postgres.app,
 * Homebrew or Docker), you don't need this script.
 */
import fs from "fs";
import path from "path";
import EmbeddedPostgres from "embedded-postgres";

const PORT = Number(process.env.LOCAL_PG_PORT ?? 5432);
const DATABASE = "x_laptop";
const dataDir = path.join(process.cwd(), ".postgres");

async function main() {
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: "postgres",
    password: "postgres",
    port: PORT,
    persistent: true,
    onLog: () => {},
  });

  if (!fs.existsSync(path.join(dataDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  try {
    await pg.createDatabase(DATABASE);
  } catch {
    // Already there from an earlier run.
  }

  console.log(`PostgreSQL is running on port ${PORT}.`);
  console.log(`DATABASE_URL=postgresql://postgres:postgres@localhost:${PORT}/${DATABASE}`);
  console.log("Press Ctrl+C to stop.");

  const stop = async () => {
    await pg.stop();
    process.exit(0);
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
