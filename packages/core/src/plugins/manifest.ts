import { readFileSync } from "node:fs";
import { z } from "zod";
import { loadPlugins } from "./load";

/**
 * What the migration step needs of a plugin. It holds the database owner's password, so it reads
 * this file instead of loading plugin code (ADR-002).
 */
const manifestSchema = z.array(
  z.strictObject({
    id: z.string().regex(/^[a-z][a-z0-9]{0,29}$/), // the same rule as a plugin's own id
    migrations: z.string().min(1),
  }),
);

export type Manifest = z.infer<typeof manifestSchema>;

/** Written when the image is built, where no password exists, from the distribution's plugin list. */
export function describePlugins(definitions: readonly unknown[]): string {
  const manifest: Manifest = loadPlugins(definitions).map(({ id, migrations }) => ({ id, migrations }));
  return JSON.stringify(manifest);
}

export function readManifest(path: string): Manifest {
  const fail = (reason: string) => new Error(`Plugin manifest ${path}: ${reason}`);
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch (error) {
    throw fail(error instanceof Error ? error.message : "cannot be read");
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw fail("is not JSON");
  }
  const parsed = manifestSchema.safeParse(json);
  if (!parsed.success) throw fail(z.prettifyError(parsed.error));
  return parsed.data;
}
