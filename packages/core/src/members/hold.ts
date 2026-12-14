import { ForbiddenException } from "@nestjs/common";
import type { Permission } from "../auth/me.schemas";
import { rolePermissions } from "../auth/permissions";
import type { Tx } from "../database/database";
import { roleSchema } from "./members.schemas";

/**
 * The guard checked the caller in an earlier transaction. This checks again and locks their row
 * until commit, so they cannot be removed between the check and the writes that follow.
 */
export async function holdPermission(
  tx: Tx,
  organizationId: string,
  membershipId: string,
  permission: Permission,
) {
  const roles = roleSchema.options.filter((role) => rolePermissions[role].includes(permission));
  const { count } = await tx.membership.updateMany({
    where: { id: membershipId, organizationId, revokedAt: null, role: { in: roles } },
    data: { revokedAt: null },
  });
  if (count === 0) throw new ForbiddenException();
}
