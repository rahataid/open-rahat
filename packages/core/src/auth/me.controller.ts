import { Controller, Get } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { ErrorDto, ValidationErrorDto } from "../http/errors";
import { CurrentPrincipal } from "./decorators";
import { meSchema, type Me } from "./me.schemas";

class MeDto extends createZodDto(meSchema) {}

@ApiTags("core")
@ApiBearerAuth()
@ApiBadRequestResponse({ type: ValidationErrorDto })
@ApiUnauthorizedResponse({ type: ErrorDto })
@Controller("me")
export class MeController {
  @Get()
  @ZodResponse({ status: 200, type: MeDto })
  get(@CurrentPrincipal() principal: Me) {
    return principal;
  }
}
