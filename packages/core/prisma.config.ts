// Used by the Prisma CLI only. `generate` needs no database; `migrate deploy` connects as the owner.
import { defineConfig } from "prisma/config";

const { DB_HOST = "localhost", DB_NAME = "openrahat", POSTGRES_PASSWORD = "" } = process.env;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: `postgresql://openrahat_owner:${encodeURIComponent(POSTGRES_PASSWORD)}@${DB_HOST}:5432/${DB_NAME}`,
  },
});
