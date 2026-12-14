import { Controller, Delete, Get, HttpCode, Param, Put } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { CurrentPrincipal, RequirePermission } from "../auth/decorators";
import type { Caller } from "../auth/me.schemas";
import { ErrorDto, ValidationErrorDto } from "../http/errors";
import { pluginInfoSchema, pluginParamsSchema } from "./plugins.schemas";
import { PluginsService } from "./plugins.service";

class PluginDto extends createZodDto(pluginInfoSchema) {}
class PluginParamsDto extends createZodDto(pluginParamsSchema) {}

/** Activation is not under `/plugins/{id}/`, which belongs to the plugin's own routes. */
@ApiTags("core")
@ApiBearerAuth()
@ApiBadRequestResponse({ type: ValidationErrorDto })
@ApiUnauthorizedResponse({ type: ErrorDto })
@Controller()
export class PluginsController {
  constructor(private readonly plugins: PluginsService) {}

  @Get("plugins")
  @ZodResponse({ status: 200, type: [PluginDto] })
  list(@CurrentPrincipal() principal: Caller) {
    return this.plugins.list(principal);
  }

  @Put("activations/:pluginId")
  @RequirePermission("plugins.manage")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ type: ErrorDto })
  @ApiNotFoundResponse({ type: ErrorDto })
  activate(@CurrentPrincipal() principal: Caller, @Param() { pluginId }: PluginParamsDto) {
    return this.plugins.activate(principal, pluginId);
  }

  @Delete("activations/:pluginId")
  @RequirePermission("plugins.manage")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiForbiddenResponse({ type: ErrorDto })
  @ApiNotFoundResponse({ type: ErrorDto })
  deactivate(@CurrentPrincipal() principal: Caller, @Param() { pluginId }: PluginParamsDto) {
    return this.plugins.deactivate(principal, pluginId);
  }
}
