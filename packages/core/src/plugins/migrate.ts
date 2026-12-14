import { migratePlugins } from "@openrahat/plugin-database";
import { ownerCredentials, pluginDatabaseConfig } from "../config";
import { loadPlugins } from "./load";

/** The migration step of a distribution, run after core's own migrations. */
export function runPluginMigrations(definitions: readonly unknown[]): Promise<void> {
  const plugins = loadPlugins(definitions);
  if (plugins.length === 0) return Promise.resolve();
  const { secret, ...address } = pluginDatabaseConfig();
  return migratePlugins(plugins, { admin: { ...address, ...ownerCredentials() }, secret }, (line) =>
    process.stdout.write(`${line}\n`),
  );
}
