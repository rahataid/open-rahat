import { z } from "zod";
import { roleSchema } from "../members/members.schemas";

export const permissionSchema = z.enum(["members.read", "members.manage"]);

/** Who is calling, in exactly one organization. */
export const meSchema = z.object({
  user: z.object({ id: z.uuid(), email: z.string() }),
  organization: z.object({ id: z.uuid(), slug: z.string(), name: z.string() }),
  membership: z.object({ id: z.uuid(), displayName: z.string(), role: roleSchema }),
  permissions: z.array(permissionSchema),
});

export type Permission = z.infer<typeof permissionSchema>;
export type Me = z.infer<typeof meSchema>;
