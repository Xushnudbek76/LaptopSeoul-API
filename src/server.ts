import "dotenv/config";
import app from "./app";
import { pool, prisma } from "./libs/prisma";

async function main() {
  await prisma.$connect();
  console.log("PostgreSQL connected successfully");

  const PORT = process.env.PORT ?? 3003;
  const server = app.listen(PORT, () => {
    console.log(`The server is running successfully 😊 on port: ${PORT}`);
    console.log(`Admin project on http://localhost:${PORT}/admin \n`);
  });

  // Close the HTTP server and database connections cleanly (Heroku sends SIGTERM on restart).
  const shutdown = () => {
    server.close(() => {
      prisma
        .$disconnect()
        .then(() => pool.end())
        .finally(() => process.exit(0));
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((err: Error) => {
  console.error("PostgreSQL connection error:", err.message);
  process.exit(1);
});
