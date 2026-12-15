import { migratePlugins } from "@openrahat/plugin-database";
import { ownerCredentials, pluginDatabaseConfig } from "../config";
import { readManifest } from "./manifest";

/** The migration step of a distribution, run after core's own migrations. */
export async function runPluginMigrations(manifestPath: string): Promise<void> {
  const plugins = readManifest(manifestPath);
  if (plugins.length === 0) return;
  const { secret, ...address } = pluginDatabaseConfig();
  await migratePlugins(plugins, { admin: { ...address, ...ownerCredentials() }, secret }, (line) =>
    process.stdout.write(`${line}\n`),
  );
}
