import { runPluginMigrations } from "@openrahat/core";
import { manifestPath } from "./manifest";

runPluginMigrations(manifestPath).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
