import { Injectable } from "@nestjs/common";
import { Database, setContext } from "../database/database";
import { InstalledPlugins } from "../plugins/installed";
import type { Caller } from "./me.schemas";
import { rolePermissions } from "./permissions";
import { hashToken } from "./tokens";

@Injectable()
export class AuthService {
  constructor(
    private readonly db: Database,
    private readonly plugins: InstalledPlugins,
  ) {}

  /** The organization comes from the token, never from the request. Checked on every call. */
  authenticate(token: string): Promise<Caller | null> {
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

      // Read on every request, so deactivating takes effect on the next one.
      const activations = await tx.pluginActivation.findMany({
        where: { organizationId: presented.organizationId },
      });
      const activePlugins = activations
        .map(({ pluginId }) => pluginId)
        .filter((id) => this.plugins.has(id));

      const { user, organization, id, displayName, role } = membership;
      return {
        user: { id: user.id, email: user.email },
        organization: { id: organization.id, slug: organization.slug, name: organization.name },
        membership: { id, displayName, role },
        permissions: [...rolePermissions[role], ...this.plugins.permissions(role, activePlugins)],
        activePlugins,
      };
    });
  }
}
