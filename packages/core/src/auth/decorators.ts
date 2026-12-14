import { RequirePermission as requirePermission } from "@openrahat/plugin-sdk";
import { SetMetadata } from "@nestjs/common";
import type { Caller, Permission } from "./me.schemas";

export { CurrentPrincipal, REQUIRED_PERMISSION } from "@openrahat/plugin-sdk";

export const IS_PUBLIC = "openrahat:public";

/** The parts of the request core reads. */
export interface HttpRequest {
  method: string;
  headers: { authorization?: string };
  query: object;
  body?: unknown;
  principal?: Caller;
}

/** Every route needs a token unless marked with this. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Core routes name core's permissions, so a typo does not compile. */
export const RequirePermission = (permission: Permission) => requirePermission(permission);
