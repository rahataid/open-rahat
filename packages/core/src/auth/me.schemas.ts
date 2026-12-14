import { z } from "zod";
import { roleSchema } from "../members/members.schemas";

/** Core's own permissions. A caller may also hold those of active plugins. */
export const permissionSchema = z.enum(["members.read", "members.manage", "plugins.manage"]);

/** Who is calling, in exactly one organization. */
export const meSchema = z.object({
  user: z.object({ id: z.uuid(), email: z.string() }),
  organization: z.object({ id: z.uuid(), slug: z.string(), name: z.string() }),
  membership: z.object({ id: z.uuid(), displayName: z.string(), role: roleSchema }),
  permissions: z.array(z.string()),
});

export type Permission = z.infer<typeof permissionSchema>;
export type Me = z.infer<typeof meSchema>;
/** The signed-in request. Response schemas strip what is not part of `Me`. */
export type Caller = Me & { activePlugins: string[] };
