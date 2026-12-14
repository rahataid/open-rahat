import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { InstalledPlugins } from "../plugins/installed";
import { AuthService } from "./auth.service";
import { IS_PUBLIC, REQUIRED_PERMISSION, type HttpRequest } from "./decorators";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly plugins: InstalledPlugins,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // By controller class, never by URL: routes match regardless of letter case. A class that is
    // neither core's nor a listed plugin's (a plugin's nested module) does not exist.
    const owner = this.plugins.ownerOf(context.getClass());
    if (owner === undefined) throw new NotFoundException();

    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets);
    if (owner === null && isPublic) return true;

    const request = context.switchToHttp().getRequest<HttpRequest>();
    const token = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? "")?.[1];
    const principal = token ? await this.auth.authenticate(token) : null;
    if (!principal) throw new UnauthorizedException();

    if (owner !== null && !principal.activePlugins.includes(owner)) throw new NotFoundException();

    const required = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRED_PERMISSION,
      targets,
    );
    // A plugin route that names no permission is closed: permissions are denied by default.
    if (owner !== null && !required) throw new ForbiddenException();
    if (required && !principal.permissions.includes(required)) throw new ForbiddenException();

    request.principal = principal;
    return true;
  }
}
