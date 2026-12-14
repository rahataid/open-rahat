import {
  createParamDecorator,
  SetMetadata,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import type { PluginRole } from "./plugin.schemas";

/** The caller, in exactly one organization. */
export interface Principal {
  organization: { id: string };
  membership: { id: string; role: PluginRole };
  /** A person in several organizations has one user id: attribute actions to the membership. */
  user: { id: string };
  permissions: string[];
}

export const REQUIRED_PERMISSION = "openrahat:permission";

/** Every plugin route needs one: a route that names no permission answers 403. */
export const RequirePermission = (permission: string) =>
  SetMetadata(REQUIRED_PERMISSION, permission);

export const CurrentPrincipal = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { principal } = context.switchToHttp().getRequest<{ principal?: Principal }>();
  if (!principal) throw new UnauthorizedException();
  return principal;
});
