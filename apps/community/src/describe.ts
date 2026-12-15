import { writeFileSync } from "node:fs";
import { describePlugins } from "@openrahat/core";
import { manifestPath } from "./manifest";
import { plugins } from "./plugins";

// Run while the image is built, so the migration step never loads plugin code.
writeFileSync(manifestPath, describePlugins(plugins));
