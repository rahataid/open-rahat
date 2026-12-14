import { Body, Controller, Delete, Get, HttpCode, Param, Post } from "@nestjs/common";
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import { createZodDto, ZodResponse } from "nestjs-zod";
import { CurrentPrincipal, RequirePermission } from "../auth/decorators";
import type { Me } from "../auth/me.schemas";
import { ErrorDto, ValidationErrorDto } from "../http/errors";
import {
  createdMemberSchema,
  createMemberSchema,
  memberParamsSchema,
  memberSchema,
} from "./members.schemas";
import { MembersService } from "./members.service";

class CreateMemberDto extends createZodDto(createMemberSchema) {}
class MemberDto extends createZodDto(memberSchema) {}
class CreatedMemberDto extends createZodDto(createdMemberSchema) {}
class MemberParamsDto extends createZodDto(memberParamsSchema) {}

@ApiTags("core")
@ApiBearerAuth()
@ApiBadRequestResponse({ type: ValidationErrorDto })
@ApiUnauthorizedResponse({ type: ErrorDto })
@ApiForbiddenResponse({ type: ErrorDto })
@Controller("members")
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @RequirePermission("members.read")
  @ZodResponse({ status: 200, type: [MemberDto] })
  list(@CurrentPrincipal() principal: Me) {
    return this.members.list(principal);
  }

  @Get(":id")
  @RequirePermission("members.read")
  @ZodResponse({ status: 200, type: MemberDto })
  @ApiNotFoundResponse({ type: ErrorDto })
  get(@CurrentPrincipal() principal: Me, @Param() { id }: MemberParamsDto) {
    return this.members.get(principal, id);
  }

  @Post()
  @RequirePermission("members.manage")
  @ZodResponse({ status: 201, type: CreatedMemberDto })
  @ApiConflictResponse({ type: ErrorDto })
  add(@CurrentPrincipal() principal: Me, @Body() body: CreateMemberDto) {
    return this.members.add(principal, body);
  }

  @Delete(":id")
  @RequirePermission("members.manage")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiNotFoundResponse({ type: ErrorDto })
  @ApiConflictResponse({ type: ErrorDto })
  remove(@CurrentPrincipal() principal: Me, @Param() { id }: MemberParamsDto) {
    return this.members.remove(principal, id);
  }
}
