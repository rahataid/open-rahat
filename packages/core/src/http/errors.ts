import {
  BadRequestException,
  Catch,
  type ArgumentsHost,
  type ExceptionFilter,
} from "@nestjs/common";
import { createZodDto } from "nestjs-zod";
import { errorSchema, validationErrorSchema, type InputIssue } from "./errors.schemas";

export class ValidationErrorDto extends createZodDto(validationErrorSchema) {}
export class ErrorDto extends createZodDto(errorSchema) {}

export function validationError(errors: InputIssue[]) {
  return new BadRequestException({ statusCode: 400, message: "Validation failed", errors });
}

interface HttpResponse {
  status(code: number): { json(body: unknown): void };
}

/** Gives every 400 the one shape, including those the body parser raises before any schema runs. */
@Catch(BadRequestException)
export class BadRequestShapeFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost) {
    const ours = validationErrorSchema.safeParse(exception.getResponse());
    const body = ours.success
      ? ours.data
      : validationError([{ path: "", message: "Malformed request body" }]).getResponse();
    host.switchToHttp().getResponse<HttpResponse>().status(400).json(body);
  }
}
