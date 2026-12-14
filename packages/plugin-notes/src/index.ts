import { definePlugin, Module } from "@openrahat/plugin-sdk";
import { NotesController } from "./notes.controller";
import { NotesService } from "./notes.service";

@Module({ controllers: [NotesController], providers: [NotesService] })
class NotesModule {}

export default definePlugin({
  id: "notes",
  version: "0.1.0",
  compatibility: "^0.1.0",
  permissions: {
    "notes.read": ["admin", "member"],
    "notes.write": ["admin"],
  },
  module: NotesModule,
  migrations: `${__dirname}/../migrations`,
});
