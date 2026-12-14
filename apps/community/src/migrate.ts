import { runPluginMigrations } from "@openrahat/core";
import { plugins } from "./plugins";

runPluginMigrations(plugins).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
