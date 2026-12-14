import type { z } from "zod";
import type { Principal } from "./principal";

export interface PluginSql {
  /** Runs one parameterized statement and parses every returned row with `row`. */
  query<S extends z.ZodType>(row: S, text: string, values?: unknown[]): Promise<z.infer<S>[]>;
}

/** A plugin's own schema. Inject it; the platform provides one per plugin. */
abstract class Contract {
  /** Runs `work` in one transaction that sees only the caller's organization. */
  abstract transaction<T>(who: Principal, work: (sql: PluginSql) => Promise<T>): Promise<T>;
}

// The class is the injection token. An outside plugin can bring its own copy of the SDK, and every
// copy must hand out the same one.
const key = Symbol.for("@openrahat/plugin-sdk:PluginDatabase");
const shared = globalThis as { [key]?: typeof Contract };

export const PluginDatabase = (shared[key] ??= Contract);
export type PluginDatabase = Contract;
