import { z } from "zod";

export const pluginInfoSchema = z.object({
  id: z.string(),
  version: z.string(),
  permissions: z.array(z.string()),
  active: z.boolean(),
});

export const pluginParamsSchema = z.strictObject({
  pluginId: z.string().max(30).regex(/^[a-z][a-z0-9]*$/),
});

export type PluginInfo = z.infer<typeof pluginInfoSchema>;
