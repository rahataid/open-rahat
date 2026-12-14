import { pluginSchema, SDK_VERSION, type PluginDefinition } from "@openrahat/plugin-sdk";
import { satisfies, valid, validRange } from "semver";
import { z } from "zod";

/** Checks every listed plugin before anything of it runs or is migrated. */
export function loadPlugins(definitions: readonly unknown[]): PluginDefinition[] {
  const seen = new Set<string>();
  return definitions.map((definition, index) => {
    const named = z.object({ id: z.string() }).safeParse(definition);
    const name = named.success ? `"${named.data.id}"` : `#${index + 1}`;
    const refuse = (reason: string) => new Error(`Plugin ${name} was refused: ${reason}`);

    const parsed = pluginSchema.safeParse(definition);
    if (!parsed.success) throw refuse(z.prettifyError(parsed.error));
    const { id, version, compatibility } = parsed.data;
    if (seen.has(id)) throw refuse("another plugin has the same id");
    seen.add(id);
    if (!valid(version)) throw refuse(`"${version}" is not a version`);
    if (!validRange(compatibility) || !satisfies(SDK_VERSION, compatibility)) {
      throw refuse(`it needs SDK ${compatibility}, this is ${SDK_VERSION}`);
    }
    return parsed.data;
  });
}
