import { Injectable, NotFoundException } from "@nestjs/common";
import type { Caller } from "../auth/me.schemas";
import { Database, type Tx } from "../database/database";
import { holdPermission } from "../members/hold";
import { InstalledPlugins } from "./installed";
import type { PluginInfo } from "./plugins.schemas";

/** Which installed plugins an organization has turned on. */
@Injectable()
export class PluginsService {
  constructor(
    private readonly db: Database,
    private readonly installed: InstalledPlugins,
  ) {}

  list({ activePlugins }: Caller): PluginInfo[] {
    return this.installed.plugins.map(({ id, version, permissions }) => ({
      id,
      version,
      permissions: Object.keys(permissions),
      active: activePlugins.includes(id),
    }));
  }

  async activate(principal: Caller, pluginId: string): Promise<void> {
    await this.change(principal, pluginId, (tx, organizationId) =>
      tx.pluginActivation.createMany({
        data: [{ organizationId, pluginId }],
        skipDuplicates: true,
      }),
    );
  }

  /** The plugin's data stays. */
  async deactivate(principal: Caller, pluginId: string): Promise<void> {
    await this.change(principal, pluginId, (tx, organizationId) =>
      tx.pluginActivation.deleteMany({ where: { organizationId, pluginId } }),
    );
  }

  private async change(
    { organization: { id: organizationId }, membership }: Caller,
    pluginId: string,
    write: (tx: Tx, organizationId: string) => PromiseLike<unknown>,
  ) {
    if (!this.installed.has(pluginId)) throw new NotFoundException();
    await this.db.transaction({ organizationId }, async (tx) => {
      await holdPermission(tx, organizationId, membership.id, "plugins.manage");
      await write(tx, organizationId);
    });
  }
}
