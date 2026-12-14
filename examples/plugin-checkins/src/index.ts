import { definePlugin, Module } from "@openrahat/plugin-sdk";
import { CheckinsController } from "./checkins.controller";
import { CheckinsService } from "./checkins.service";

@Module({ controllers: [CheckinsController], providers: [CheckinsService] })
class CheckinsModule {}

export default definePlugin({
  id: "checkins",
  version: "0.1.0",
  compatibility: "^0.1.0",
  permissions: {
    "checkins.read": ["admin", "member"],
    "checkins.create": ["admin", "member"],
  },
  module: CheckinsModule,
  migrations: `${__dirname}/../migrations`,
});
