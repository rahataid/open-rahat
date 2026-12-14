import type { Principal, PluginDatabase, PluginSql } from "@openrahat/plugin-sdk";
import { escapeIdentifier, escapeLiteral, Pool, type PoolClient, type QueryConfig } from "pg";
import { z } from "zod";
import { pendingMigrations, readMigrations } from "./files";
import type { Address, MigratablePlugin } from "./migrate";
import { pluginPassword, schemaName } from "./names";

function handle(client: PoolClient, isOpen: () => boolean): PluginSql {
  return {
    async query<S extends z.ZodType>(row: S, text: string, values: unknown[] = []) {
      // The connection goes back to the pool and may next serve another organization.
      if (!isOpen()) throw new Error("The transaction has ended");
      // The extended protocol takes one statement, so joined-up input cannot add a second.
      const statement: QueryConfig & { queryMode: "extended" } = {
        text,
        values,
        queryMode: "extended",
      };
      const result = await client.query<Record<string, unknown>>(statement);
      return z.array(row).parse(result.rows);
    },
  };
}

/** One plugin's pool, logged in as its own role. */
export class PluginConnection implements PluginDatabase {
  readonly target: string;
  private readonly pool: Pool;

  constructor(
    private readonly plugin: MigratablePlugin,
    { secret, ...address }: Address & { secret: string },
    onConnectionLost: (error: Error) => void,
  ) {
    const user = schemaName(plugin.id);
    this.target = `${address.host}:${address.port}/${address.database} as ${user}`;
    this.pool = new Pool({
      ...address,
      user,
      password: pluginPassword(secret, plugin.id),
      max: 5,
      connectionTimeoutMillis: 5_000,
    });
    this.pool.on("error", onConnectionLost);
  }

  /** Proves the role can log in and that every migration file has been applied. */
  async check(): Promise<void> {
    const ledger = `${escapeIdentifier(schemaName(this.plugin.id))}._migrations`;
    const { rows } = await this.pool.query<{ name: string; checksum: string }>(
      `SELECT name, checksum FROM ${ledger}`,
    );
    const [pending] = pendingMigrations(readMigrations(this.plugin.migrations), rows);
    if (pending) throw new Error(`pending migration ${pending.name}`);
  }

  async transaction<T>(who: Principal, work: (sql: PluginSql) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    let open = true;
    let broken = false;
    try {
      await client.query("BEGIN");
      // Not set_config: plugin roles may not run it, so SQL injected into a query cannot either.
      const organization = escapeLiteral(who.organization.id);
      await client.query(`SET LOCAL app.organization_id = ${organization}`);
      const result = await work(handle(client, () => open));
      open = false;
      // A failed statement the plugin caught leaves the transaction aborted: COMMIT rolls back.
      const { command } = await client.query("COMMIT");
      if (command === "ROLLBACK") throw new Error("The transaction failed and was rolled back");
      return result;
    } catch (error) {
      open = false;
      await client.query("ROLLBACK").catch(() => (broken = true));
      throw error;
    } finally {
      // Cursors, session settings and locks would otherwise reach the next organization.
      await client.query("DISCARD ALL").catch(() => (broken = true));
      client.release(broken);
    }
  }

  close(): Promise<void> {
    return this.pool.end();
  }
}
