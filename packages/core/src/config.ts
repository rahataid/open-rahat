import { z } from "zod";

const environment = z.object({
  DB_HOST: z.string().min(1),
  DB_NAME: z.string().min(1),
  APP_DB_PASSWORD: z.string().min(1),
});

/** The application always connects as the unprivileged role. */
export function databaseConfig() {
  const env = environment.parse(process.env);
  return {
    host: env.DB_HOST,
    port: 5432,
    database: env.DB_NAME,
    user: "openrahat_app",
    password: env.APP_DB_PASSWORD,
    // Without a limit, an unreachable server would hang the start with nothing in the log.
    connectionTimeoutMillis: 5_000,
  };
}
