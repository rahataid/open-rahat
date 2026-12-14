import { z } from "zod";

export const SDK_VERSION = "0.1.0";

/** The built-in roles a plugin can grant its permissions to. */
export const pluginRoleSchema = z.enum(["admin", "member"]);

export const pluginSchema = z
  .strictObject({
    // The id names a schema, two database roles and a route, so it stays this narrow.
    id: z
      .string()
      .regex(/^[a-z][a-z0-9]{0,29}$/, "use 1 to 30 lower-case letters or digits, a letter first"),
    version: z.string().min(1),
    /** The SDK versions the plugin works with, as a semver range. */
    compatibility: z.string().min(1),
    /** Each permission, and the roles that get it while the plugin is active. */
    permissions: z.record(z.string(), z.array(pluginRoleSchema)),
    /** An ordinary NestJS module class. */
    module: z.custom<new (...args: never[]) => unknown>(
      (value) => typeof value === "function",
      "must be a NestJS module class",
    ),
    /** The folder of numbered .sql files. */
    migrations: z.string().min(1),
  })
  .superRefine(({ id, permissions }, context) => {
    for (const name of Object.keys(permissions)) {
      if (!new RegExp(`^${id}\\.[a-z][a-z0-9_.-]*$`).test(name)) {
        context.addIssue({
          code: "custom",
          path: ["permissions", name],
          message: `a permission name must start with "${id}."`,
        });
      }
    }
  });

export type PluginRole = z.infer<typeof pluginRoleSchema>;
export type PluginDefinition = z.infer<typeof pluginSchema>;
