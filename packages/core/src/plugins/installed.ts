import { Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { PluginConnection } from "@openrahat/plugin-database";
import type { PluginDefinition, PluginRole } from "@openrahat/plugin-sdk";
import { pluginDatabaseConfig } from "../config";

/** The plugins this application was built with, and the connection each one is given. */
export class InstalledPlugins implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger("Database");
  private readonly connections = new Map<string, PluginConnection>();
  /** Every known controller: a plugin's id, or null for core's own. */
  private readonly owners = new Map<object, string | null>();

  constructor(
    readonly plugins: PluginDefinition[],
    coreControllers: object[],
  ) {
    for (const controller of coreControllers) this.owners.set(controller, null);
    const config = plugins.length > 0 ? pluginDatabaseConfig() : undefined;
    for (const plugin of plugins) {
      for (const controller of this.controllersOf(plugin)) {
        if (this.owners.has(controller)) {
          throw new Error(`Plugin "${plugin.id}" lists a controller that is already registered`);
        }
        this.owners.set(controller, plugin.id);
      }
      const connection = new PluginConnection(plugin, config!, (error) =>
        this.logger.error(`Database connection lost: ${error.message}`),
      );
      this.connections.set(plugin.id, connection);
    }
  }

  controllersOf({ module }: PluginDefinition): (new () => unknown)[] {
    return (Reflect.getMetadata("controllers", module) as (new () => unknown)[] | undefined) ?? [];
  }

  /** undefined for a controller nobody registered. */
  ownerOf(controller: object): string | null | undefined {
    return this.owners.get(controller);
  }

  has(id: string): boolean {
    return this.connections.has(id);
  }

  connection(id: string): PluginConnection {
    return this.connections.get(id)!;
  }

  /** What the active plugins give this role. */
  permissions(role: PluginRole, active: string[]): string[] {
    return this.plugins
      .filter(({ id }) => active.includes(id))
      .flatMap(({ permissions }) =>
        Object.entries(permissions)
          .filter(([, roles]) => roles.includes(role))
          .map(([name]) => name),
      );
  }

  /** One line per plugin, and no start with a missing role or a pending migration (ADR-007). */
  async onModuleInit() {
    for (const [id, connection] of this.connections) {
      try {
        await connection.check();
      } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        this.logger.error(`Database connection failed (${connection.target}): ${reason}`);
        throw new Error(`Plugin "${id}" cannot start: ${reason}`, { cause: error });
      }
      this.logger.log(`Database connected (${connection.target})`);
    }
  }

  async onModuleDestroy() {
    await Promise.all([...this.connections.values()].map((connection) => connection.close()));
  }
}
