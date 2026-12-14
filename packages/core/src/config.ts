import { z } from "zod";

const environment = z.object({
  DB_HOST: z.string().min(1),
  DB_NAME: z.string().min(1),
  APP_DB_PASSWORD: z.string().min(1),
});

const pluginEnvironment = z.object({
  DB_HOST: z.string().min(1),
  DB_NAME: z.string().min(1),
  PLUGIN_DB_SECRET: z.string().min(16),
});

/** Where plugins connect, and the secret their role passwords are derived from. */
export function pluginDatabaseConfig() {
  const env = pluginEnvironment.parse(process.env);
  return { host: env.DB_HOST, port: 5432, database: env.DB_NAME, secret: env.PLUGIN_DB_SECRET };
}

const ownerEnvironment = z.object({
  POSTGRES_USER: z.string().min(1),
  POSTGRES_PASSWORD: z.string().min(1),
});

/** The database owner. Only the migration step has these variables. */
export function ownerCredentials() {
  const env = ownerEnvironment.parse(process.env);
  return { user: env.POSTGRES_USER, password: env.POSTGRES_PASSWORD };
}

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
