// The public contract. A plugin imports this package and nothing else; add an export only when a
// plugin needs it, because it is then something to keep compatible.
import type { PluginDefinition } from "./plugin.schemas";

export { Body, Controller, Get, Injectable, Module, NotFoundException, Param, Post } from "@nestjs/common";
export { createZodDto, ZodResponse } from "nestjs-zod";
export { z } from "zod";
export { PluginDatabase, type PluginSql } from "./database";
export {
  pluginRoleSchema,
  pluginSchema,
  SDK_VERSION,
  type PluginDefinition,
  type PluginRole,
} from "./plugin.schemas";
export { CurrentPrincipal, REQUIRED_PERMISSION, RequirePermission, type Principal } from "./principal";

/** Types a definition. The platform checks it again before using it. */
export const definePlugin = (definition: PluginDefinition): PluginDefinition => definition;
