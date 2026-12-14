import type { z } from "zod";
import type { Principal } from "./principal";

export interface PluginSql {
  /** Runs one parameterized statement and parses every returned row with `row`. */
  query<S extends z.ZodType>(row: S, text: string, values?: unknown[]): Promise<z.infer<S>[]>;
}

/** A plugin's own schema. Inject it; the platform provides one per plugin. */
export abstract class PluginDatabase {
  /** Runs `work` in one transaction that sees only the caller's organization. */
  abstract transaction<T>(who: Principal, work: (sql: PluginSql) => Promise<T>): Promise<T>;
}
