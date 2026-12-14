import {
  Body,
  Controller,
  createZodDto,
  CurrentPrincipal,
  Get,
  Post,
  RequirePermission,
  ZodResponse,
} from "@openrahat/plugin-sdk";
import type { Principal } from "@openrahat/plugin-sdk";
import { checkinSchema, createCheckinSchema } from "./checkins.schemas";
import { CheckinsService } from "./checkins.service";

class CreateCheckinDto extends createZodDto(createCheckinSchema) {}
class CheckinDto extends createZodDto(checkinSchema) {}

/** Mounted by the platform at `/plugins/checkins`. */
@Controller()
export class CheckinsController {
  constructor(private readonly checkins: CheckinsService) {}

  @Get()
  @RequirePermission("checkins.read")
  @ZodResponse({ status: 200, type: [CheckinDto] })
  list(@CurrentPrincipal() principal: Principal) {
    return this.checkins.list(principal);
  }

  @Post()
  @RequirePermission("checkins.create")
  @ZodResponse({ status: 201, type: CheckinDto })
  create(@CurrentPrincipal() principal: Principal, @Body() body: CreateCheckinDto) {
    return this.checkins.create(principal, body);
  }
}
