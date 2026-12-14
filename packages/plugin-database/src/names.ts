import { createHmac } from "node:crypto";

export const schemaName = (id: string) => `plugin_${id}`;

/** Derived from one secret, so installing a plugin needs no new variable (ADR-002). */
export function pluginPassword(secret: string, id: string): string {
  return createHmac("sha256", secret).update(schemaName(id)).digest("hex");
}
