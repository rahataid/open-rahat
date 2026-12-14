import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE, NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { cleanupOpenApiDoc, ZodSerializerInterceptor } from "nestjs-zod";
import { AuthGuard } from "./auth/auth.guard";
import { AuthService } from "./auth/auth.service";
import { MeController } from "./auth/me.controller";
import { Database } from "./database/database";
import { HealthController } from "./health.controller";
import { BadRequestShapeFilter } from "./http/errors";
import { InputValidationPipe, UndeclaredInputGuard } from "./http/input";
import { MembersController } from "./members/members.controller";
import { MembersService } from "./members/members.service";

export { runCli } from "./cli";
export type { Me } from "./auth/me.schemas";
export type { CreatedMember, Member } from "./members/members.schemas";

@Module({
  controllers: [HealthController, MeController, MembersController],
  providers: [
    Database,
    AuthService,
    MembersService,
    // Guards run in this order: who is calling, then whether the request is well formed.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: UndeclaredInputGuard },
    { provide: APP_PIPE, useClass: InputValidationPipe },
    { provide: APP_FILTER, useClass: BadRequestShapeFilter },
    // Strips anything a response schema does not list.
    { provide: APP_INTERCEPTOR, useClass: ZodSerializerInterceptor },
  ],
})
class CoreModule {}

/** Builds the engine every distribution runs. Distributions add configuration, not copies. */
export async function createApp({ title }: { title: string }): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(CoreModule);
  app.disable("x-powered-by");
  app.enableShutdownHooks();

  const config = new DocumentBuilder().setTitle(title).setVersion("0.1.0").addBearerAuth().build();
  SwaggerModule.setup(
    "docs",
    app,
    () => cleanupOpenApiDoc(SwaggerModule.createDocument(app, config)),
    { jsonDocumentUrl: "openapi.json" },
  );
  return app;
}
