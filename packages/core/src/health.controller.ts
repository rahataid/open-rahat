import { Controller, Get } from "@nestjs/common";
import { ApiBadRequestResponse, ApiTags } from "@nestjs/swagger";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { Public } from "./auth/decorators";
import { healthSchema } from "./health.schemas";
import { ValidationErrorDto } from "./http/errors";

class HealthDto extends createZodDto(healthSchema) {}

@ApiTags("core")
@ApiBadRequestResponse({ type: ValidationErrorDto })
@Controller("health")
export class HealthController {
  @Public()
  @Get()
  @ZodResponse({ status: 200, type: HealthDto })
  check() {
    return { status: "ok" as const };
  }
}
