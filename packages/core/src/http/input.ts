import {
  Injectable,
  type ArgumentMetadata,
  type CanActivate,
  type ExecutionContext,
  type PipeTransform,
} from "@nestjs/common";
import { ROUTE_ARGS_METADATA } from "@nestjs/common/constants";
import { RouteParamtypes } from "@nestjs/common/enums/route-paramtypes.enum";
import { createZodValidationPipe } from "nestjs-zod";
import { ZodError } from "zod";
import type { HttpRequest } from "../auth/decorators";
import { validationError } from "./errors";

const ZodPipe = createZodValidationPipe({
  strictSchemaDeclaration: true, // an input without a schema fails closed
  createValidationException: (error: unknown) =>
    validationError(
      error instanceof ZodError
        ? error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message }))
        : [],
    ),
});

@Injectable()
export class InputValidationPipe implements PipeTransform {
  private readonly zod = new ZodPipe();

  transform(value: unknown, metadata: ArgumentMetadata): unknown {
    // Custom parameters (the principal) are set by the server, not sent by the client.
    return metadata.type === "custom" ? value : this.zod.transform(value, metadata);
  }
}

/** Whether the handler has an `@Body()` parameter. */
function declaresBody(context: ExecutionContext): boolean {
  const parameters = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    context.getClass(),
    context.getHandler().name,
  ) as object | undefined;
  return Object.keys(parameters ?? {}).some((key) => key.startsWith(`${RouteParamtypes.BODY}:`));
}

/** Refuses input a route does not declare, which the pipe never sees. */
// shortcut: no route takes query parameters yet, so every query string is refused;
// allow them per route when one does.
@Injectable()
export class UndeclaredInputGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { query, body } = context.switchToHttp().getRequest<HttpRequest>();
    const issues = Object.keys(query).map((path) => ({
      path,
      message: "Query parameters are not accepted",
    }));
    const sent = typeof body === "object" && body !== null && Object.keys(body).length > 0;
    if (sent && !declaresBody(context)) {
      issues.push({ path: "", message: "A request body is not accepted" });
    }
    if (issues.length > 0) throw validationError(issues);
    return true;
  }
}
