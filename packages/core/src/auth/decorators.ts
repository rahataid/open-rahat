import {
  createParamDecorator,
  SetMetadata,
  UnauthorizedException,
  type ExecutionContext,
} from "@nestjs/common";
import type { Me, Permission } from "./me.schemas";

export const IS_PUBLIC = "openrahat:public";
export const REQUIRED_PERMISSION = "openrahat:permission";

/** The parts of the request core reads. */
export interface HttpRequest {
  method: string;
  headers: { authorization?: string };
  query: object;
  body?: unknown;
  principal?: Me;
}

/** Every route needs a token unless marked with this. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const RequirePermission = (permission: Permission) =>
  SetMetadata(REQUIRED_PERMISSION, permission);

export const CurrentPrincipal = createParamDecorator((_: unknown, context: ExecutionContext) => {
  const { principal } = context.switchToHttp().getRequest<HttpRequest>();
  if (!principal) throw new UnauthorizedException();
  return principal;
});
