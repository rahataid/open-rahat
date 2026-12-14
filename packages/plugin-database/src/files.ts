import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export interface Migration {
  name: string;
  sql: string;
  checksum: string;
}

export function readMigrations(folder: string): Migration[] {
  return readdirSync(folder)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => {
      // Files run in name order, so the number is fixed-width.
      if (!/^\d{3}_[a-z0-9_]+\.sql$/.test(name)) {
        throw new Error(`Migration ${name} must be named like 001_create_things.sql`);
      }
      const sql = readFileSync(join(folder, name), "utf8");
      return { name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
    });
}

/** The files not yet applied. Refuses a history that no longer matches the files. */
export function pendingMigrations(
  files: Migration[],
  applied: { name: string; checksum: string }[],
): Migration[] {
  for (const { name, checksum } of applied) {
    const file = files.find((candidate) => candidate.name === name);
    if (!file) throw new Error(`Migration ${name} was applied but its file is missing`);
    if (file.checksum !== checksum) {
      throw new Error(`Migration ${name} was changed after it was applied`);
    }
  }
  return files.filter((file) => !applied.some(({ name }) => name === file.name));
}
