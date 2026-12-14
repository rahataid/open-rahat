import type { Role } from "../members/members.schemas";
import type { Permission } from "./me.schemas";

export const rolePermissions: Record<Role, Permission[]> = {
  admin: ["members.read", "members.manage", "plugins.manage"],
  member: ["members.read"],
};
