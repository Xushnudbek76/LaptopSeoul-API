import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Read directly (not with env()) so `prisma generate` also works where
    // DATABASE_URL isn't set, such as during a build.
    url: process.env.DATABASE_URL ?? "",
  },
});
