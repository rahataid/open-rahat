import "reflect-metadata";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { HealthController } from "./health.controller";

@Module({ controllers: [HealthController] })
class CoreModule {}

/** Builds the engine every distribution runs. Distributions add configuration, not copies. */
export async function createApp({ title }: { title: string }): Promise<NestExpressApplication> {
  const app = await NestFactory.create<NestExpressApplication>(CoreModule);
  app.disable("x-powered-by");
  app.enableShutdownHooks();

  const config = new DocumentBuilder().setTitle(title).setVersion("0.1.0").build();
  SwaggerModule.setup("docs", app, () => SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: "openapi.json",
  });
  return app;
}
