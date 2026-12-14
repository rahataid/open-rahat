import {
  Body,
  Controller,
  createZodDto,
  CurrentPrincipal,
  Get,
  Param,
  Post,
  RequirePermission,
  ZodResponse,
} from "@openrahat/plugin-sdk";
import type { Principal } from "@openrahat/plugin-sdk";
import { createNoteSchema, noteParamsSchema, noteSchema } from "./notes.schemas";
import { NotesService } from "./notes.service";

class CreateNoteDto extends createZodDto(createNoteSchema) {}
class NoteDto extends createZodDto(noteSchema) {}
class NoteParamsDto extends createZodDto(noteParamsSchema) {}

/** Mounted by the platform at `/plugins/notes`. */
@Controller()
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  @RequirePermission("notes.read")
  @ZodResponse({ status: 200, type: [NoteDto] })
  list(@CurrentPrincipal() principal: Principal) {
    return this.notes.list(principal);
  }

  @Get(":id")
  @RequirePermission("notes.read")
  @ZodResponse({ status: 200, type: NoteDto })
  get(@CurrentPrincipal() principal: Principal, @Param() { id }: NoteParamsDto) {
    return this.notes.get(principal, id);
  }

  @Post()
  @RequirePermission("notes.write")
  @ZodResponse({ status: 201, type: NoteDto })
  create(@CurrentPrincipal() principal: Principal, @Body() body: CreateNoteDto) {
    return this.notes.create(principal, body);
  }
}
