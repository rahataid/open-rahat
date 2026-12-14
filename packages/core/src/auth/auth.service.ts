import { Injectable } from "@nestjs/common";
import { Database, setContext } from "../database/database";
import type { Me } from "./me.schemas";
import { rolePermissions } from "./permissions";
import { hashToken } from "./tokens";

@Injectable()
export class AuthService {
  constructor(private readonly db: Database) {}

  /** The organization comes from the token, never from the request. Checked on every call. */
  authenticate(token: string): Promise<Me | null> {
    const tokenHash = hashToken(token);
    return this.db.transaction({ tokenHash }, async (tx) => {
      const presented = await tx.apiToken.findUnique({ where: { tokenHash } });
      if (!presented) return null;

      await setContext(tx, { organizationId: presented.organizationId });
      const membership = await tx.membership.findFirst({
        where: { id: presented.membershipId, revokedAt: null },
        include: { user: true, organization: true },
      });
      if (!membership) return null;

      const { user, organization, id, displayName, role } = membership;
      return {
        user: { id: user.id, email: user.email },
        organization: { id: organization.id, slug: organization.slug, name: organization.name },
        membership: { id, displayName, role },
        permissions: rolePermissions[role],
      };
    });
  }
}
